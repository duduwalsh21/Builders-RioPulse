import { and, eq } from "drizzle-orm";
import { db, schema as s } from "./db";
import { usuarioDemo } from "./assistente";
import { HttpError } from "./http";
import { tick } from "./motor/repository";
import { preverChegadas } from "./motor/previsao";
import {aplicarImpactos} from "./demo/cenarios";
import {carregarImpactos} from "./demo/cenarios-db";
export async function confirmarLembrete(id: string) {
  const user = await usuarioDemo();
  return db.transaction(async (tx) => {
    const [clock] = await tx
      .select()
      .from(s.relogio)
      .where(eq(s.relogio.id, 1))
      .for("share");
    const [p] = await tx
      .select()
      .from(s.propostaLembrete)
      .where(
        and(
          eq(s.propostaLembrete.id, id),
          eq(s.propostaLembrete.usuario_id, user),
        ),
      )
      .for("update");
    if (
      !p ||
      p.rodada_id !== clock.rodada_id ||
      p.expira_em.getTime() < Date.now()
    )
      throw new HttpError(409, "A proposta expirou. Peça um novo lembrete.");
    if (p.lembrete_id)
      return { ok: true, id: p.lembrete_id, ja_confirmado: true };
    const [r] = await tx
      .insert(s.lembrete)
      .values({
        usuario_id: user,
        stop_id: p.stop_id,
        servico: p.servico,
        antecedencia_min: p.antecedencia_min,
        rodada_id: p.rodada_id,
      })
      .returning();
    await tx
      .update(s.propostaLembrete)
      .set({ confirmado_em: new Date(), lembrete_id: r.id })
      .where(eq(s.propostaLembrete.id, id));
    return { ok: true, id: r.id, ja_confirmado: false };
  });
}
/** Aviso dentro da tela aberta; não promete push ou envio fora do navegador. */
export async function lembretesDoUsuario() {
  const { state, context } = await tick(),
    user = await usuarioDemo();
  const impactos=await carregarImpactos(state.rodada,state.processado);
  const rows = await db
    .select()
    .from(s.lembrete)
    .where(
      and(
        eq(s.lembrete.usuario_id, user),
        eq(s.lembrete.rodada_id, state.rodada),
      ),
    );
  for (const r of rows)
    if (r.status === "ativo") {
      const next = aplicarImpactos(preverChegadas(state, r.stop_id, context, r.servico),impactos)[0];
      if (
        next &&
        next.chegada_prevista - state.processado <= r.antecedencia_min * 60000
      ) {
        await db
          .update(s.lembrete)
          .set({
            status: "disparado",
            disparado_em: new Date(state.processado),
          })
          .where(and(eq(s.lembrete.id, r.id), eq(s.lembrete.status, "ativo")));
        r.status = "disparado";
        r.disparado_em = new Date(state.processado);
      }
    }
  return rows;
}
