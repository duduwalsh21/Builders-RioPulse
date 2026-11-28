import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/lib/db";
import { usuarioDemo } from "@/lib/assistente";
import { HttpError } from "@/lib/http";
import { tick } from "@/lib/motor/repository";
import { preverChegadas } from "@/lib/motor/previsao";
import { aplicarImpactos } from "@/lib/demo/cenarios";
import { carregarImpactos } from "@/lib/demo/cenarios-db";
import { carregarRede } from "@/lib/transporte/rede";
import { linhasDoPonto } from "@/lib/transporte/pontos";
import { avaliarAgendas } from "./horarios";
import type { ChegadaPainel } from "@/lib/transporte/painel-ponto";

export const pedidoAgenda = z.discriminatedUnion("acao", [
  z.object({
    acao: z.literal("criar"),
    stop_id: z.string().min(1).max(80),
    linhas: z.array(z.string().trim().min(1).max(30)).min(1).max(12),
    horario: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  }),
  z.object({
    acao: z.literal("ativar"),
    id: z.number().int().positive(),
    ativo: z.boolean(),
  }),
  z.object({ acao: z.literal("remover"), id: z.number().int().positive() }),
  z.object({ acao: z.literal("ler"), id: z.number().int().positive() }),
]);

export async function salvarAgenda(input: z.infer<typeof pedidoAgenda>) {
  const user = await usuarioDemo();
  if (input.acao === "criar") {
    const rede = await carregarRede();
    const permitidas = linhasDoPonto(rede, input.stop_id).map((l) => l.linha);
    const linhas = [...new Set(input.linhas)].sort();
    if (!permitidas.length || linhas.some((l) => !permitidas.includes(l)))
      throw new HttpError(
        400,
        "Escolha linhas que atendem ao ponto de embarque.",
      );
    return db.transaction(async (tx) => {
      // Serializa o cadastro do mesmo usuário, inclusive duplo clique/reenvio.
      await tx.execute(sql`select pg_advisory_xact_lock(91824, ${user})`);
      const existentes = await tx
        .select()
        .from(s.agendaLembrete)
        .where(eq(s.agendaLembrete.usuario_id, user));
      const igual = existentes.find(
        (a) =>
          a.stop_id === input.stop_id &&
          a.horario === input.horario &&
          JSON.stringify([...a.linhas].sort()) === JSON.stringify(linhas),
      );
      if (igual) {
        await tx
          .update(s.agendaLembrete)
          .set({ ativo: true })
          .where(eq(s.agendaLembrete.id, igual.id));
        return { ok: true, id: igual.id };
      }
      if (existentes.length >= 30)
        throw new HttpError(
          400,
          "Você já tem 30 lembretes. Remova um antes de cadastrar outro.",
        );
      const [agenda] = await tx
        .insert(s.agendaLembrete)
        .values({
          usuario_id: user,
          stop_id: input.stop_id,
          linhas,
          horario: input.horario,
        })
        .returning();
      return { ok: true, id: agenda.id };
    });
  }
  if (input.acao === "ler") {
    const [n] = await db
      .select({ id: s.notificacaoLembrete.id })
      .from(s.notificacaoLembrete)
      .innerJoin(
        s.agendaLembrete,
        eq(s.agendaLembrete.id, s.notificacaoLembrete.agenda_id),
      )
      .where(
        and(
          eq(s.notificacaoLembrete.id, input.id),
          eq(s.agendaLembrete.usuario_id, user),
        ),
      );
    if (!n) throw new HttpError(404, "Aviso não encontrado.");
    await db
      .update(s.notificacaoLembrete)
      .set({ lido_em: new Date() })
      .where(eq(s.notificacaoLembrete.id, n.id));
    return { ok: true };
  }
  const filtro = and(
    eq(s.agendaLembrete.id, input.id),
    eq(s.agendaLembrete.usuario_id, user),
  );
  const rows =
    input.acao === "remover"
      ? await db
          .delete(s.agendaLembrete)
          .where(filtro)
          .returning({ id: s.agendaLembrete.id })
      : await db
          .update(s.agendaLembrete)
          .set({ ativo: input.ativo })
          .where(filtro)
          .returning({ id: s.agendaLembrete.id });
  if (!rows.length) throw new HttpError(404, "Lembrete não encontrado.");
  return { ok: true };
}

/** A consulta da tela aberta processa os avisos. Não é um serviço de push em segundo plano. */
export async function consultarAgenda() {
  const [{ state, context }, rede, user] = await Promise.all([
    tick(),
    carregarRede(),
    usuarioDemo(),
  ]);
  const impactos = await carregarImpactos(state.rodada, state.processado);
  return db.transaction(async (tx) => {
    const [clock] = await tx
      .select()
      .from(s.relogio)
      .where(eq(s.relogio.id, 1))
      .for("share");
    if (!clock || clock.rodada_id !== state.rodada)
      throw new HttpError(409, "O replay mudou. Atualizando os lembretes…");
    const agendas = await tx
      .select()
      .from(s.agendaLembrete)
      .where(eq(s.agendaLembrete.usuario_id, user))
      .orderBy(s.agendaLembrete.id)
      .for("update");
    const anteriores = await tx
      .select({
        agenda_id: s.notificacaoLembrete.agenda_id,
        dia_servico: s.notificacaoLembrete.dia_servico,
        servico: s.notificacaoLembrete.servico,
        antecedencia_min: s.notificacaoLembrete.antecedencia_min,
        referencia_id: s.notificacaoLembrete.referencia_id,
      })
      .from(s.notificacaoLembrete)
      .innerJoin(
        s.agendaLembrete,
        eq(s.agendaLembrete.id, s.notificacaoLembrete.agenda_id),
      )
      .where(
        and(
          eq(s.agendaLembrete.usuario_id, user),
          eq(s.notificacaoLembrete.rodada_id, state.rodada),
        ),
      );
    const gps = new Map<string, ChegadaPainel[]>();
    for (const stop of new Set(
      agendas.filter((a) => a.ativo).map((a) => a.stop_id),
    )) {
      gps.set(
        stop,
        aplicarImpactos(
          preverChegadas(state, stop, context, undefined, Infinity),
          impactos,
        ).map((p) => ({
          id: `gps:${p.id_veiculo}:${p.shape_id}`,
          servico: p.servico,
          destino: p.destino,
          chegada_prevista: p.chegada_prevista,
          fonte: "gps",
          id_veiculo: p.id_veiculo,
          atraso_simulado_min: p.atraso_simulado_min,
        })),
      );
    }
    const novos = avaliarAgendas({
      agendas,
      enviadas: anteriores,
      agora: state.processado,
      rede,
      gps,
      impactos,
    });
    if (novos.length)
      await tx
        .insert(s.notificacaoLembrete)
        .values(novos.map((n) => ({ ...n, rodada_id: state.rodada })))
        .onConflictDoNothing();
    const notificacoes = await tx
      .select({
        id: s.notificacaoLembrete.id,
        servico: s.notificacaoLembrete.servico,
        antecedencia_min: s.notificacaoLembrete.antecedencia_min,
        fonte: s.notificacaoLembrete.fonte,
        chegada_prevista: s.notificacaoLembrete.chegada_prevista,
        disparado_em: s.notificacaoLembrete.disparado_em,
        lido_em: s.notificacaoLembrete.lido_em,
        stop_id: s.agendaLembrete.stop_id,
        ponto: s.gtfsPonto.nome,
      })
      .from(s.notificacaoLembrete)
      .innerJoin(
        s.agendaLembrete,
        eq(s.agendaLembrete.id, s.notificacaoLembrete.agenda_id),
      )
      .innerJoin(s.gtfsPonto, eq(s.gtfsPonto.stop_id, s.agendaLembrete.stop_id))
      .where(
        and(
          eq(s.agendaLembrete.usuario_id, user),
          eq(s.notificacaoLembrete.rodada_id, state.rodada),
        ),
      )
      .orderBy(desc(s.notificacaoLembrete.id))
      .limit(50);
    return {
      agora: state.processado,
      pausado: clock.pausado,
      agendas: agendas.map((a) => ({
        ...a,
        ponto:
          rede.pontos.find((p) => p.stop_id === a.stop_id)?.nome ?? a.stop_id,
      })),
      notificacoes: notificacoes.map((n) => ({
        ...n,
        chegada_prevista: n.chegada_prevista.getTime(),
        disparado_em: n.disparado_em.getTime(),
        lido_em: n.lido_em?.toISOString() ?? null,
      })),
    };
  });
}
export type DadosAgenda = Awaited<ReturnType<typeof consultarAgenda>>;
