import { and, eq } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { HttpError } from "./http";
import { tick } from "./motor/repository";
import { evidenciaCenario } from "./demo/cenarios";

export async function decidir(
  id: number,
  input: {
    acao: "aceitou" | "ajustou" | "rejeitou";
    publicar: boolean;
    texto: string;
    pontos: string[];
  },
) {
  if (input.acao === "rejeitou" && input.publicar)
    throw new HttpError(400, "Uma rejeição não pode publicar aviso.");
  await tick();
  return db.transaction(async (tx) => {
    const [clock] = await tx
      .select()
      .from(s.relogio)
      .where(eq(s.relogio.id, 1))
      .for("update");
    const [event] = await tx
      .select()
      .from(s.evento)
      .where(and(eq(s.evento.id, id), eq(s.evento.rodada_id, clock.rodada_id)))
      .for("update");
    if (!event) throw new HttpError(404, "Evento não encontrado nesta rodada.");
    const [previous] = await tx
      .select()
      .from(s.decisao)
      .where(eq(s.decisao.evento_id, id));
    if (previous)
      throw new HttpError(409, "Este evento já recebeu uma decisão.");
    if (
      input.publicar &&
      evidenciaCenario.safeParse(event.evidencia).success &&
      !input.texto.startsWith("Simulação:")
    )
      throw new HttpError(
        400,
        "O aviso deste cenário deve começar com Simulação: para identificar os dados fictícios.",
      );
    if (input.publicar && event.resolvido_em)
      throw new HttpError(
        409,
        "O evento se resolveu. Atualize a tela antes de decidir.",
      );
    if (
      input.publicar &&
      (!input.texto.trim() || !input.pontos.length || !event.servico)
    )
      throw new HttpError(400, "Informe texto, linha e pontos para publicar.");
    if (input.publicar) {
      const allowed = await tx
        .select()
        .from(s.pontoTrajeto)
        .innerJoin(s.trajeto, eq(s.pontoTrajeto.shape_id, s.trajeto.shape_id))
        .where(
          event.shape_id
            ? eq(s.pontoTrajeto.shape_id, event.shape_id)
            : eq(s.trajeto.servico, event.servico!),
        );
      const ids = new Set(allowed.map((p) => p.ponto_trajeto.stop_id));
      if (input.pontos.some((p) => !ids.has(p)))
        throw new HttpError(
          400,
          "Selecione pontos servidos pelo trajeto do evento.",
        );
    }
    await tx.insert(s.decisao).values({
      evento_id: id,
      acao: input.acao,
      publicar: input.publicar,
      texto_final: input.texto || null,
      operador: "Operador da demonstração",
      decidido_em_simulado: clock.processado_ate,
    });
    if (input.publicar) {
      const [notice] = await tx
        .insert(s.aviso)
        .values({
          evento_id: id,
          texto: input.texto,
          servico: event.servico!,
          valido_de: clock.processado_ate,
          valido_ate: new Date(clock.processado_ate.getTime() + 10 * 60_000),
        })
        .returning();
      await tx.insert(s.avisoPonto).values(
        [...new Set(input.pontos)].map((stop_id) => ({
          aviso_id: notice.id,
          stop_id,
        })),
      );
    }
    await tx
      .update(s.evento)
      .set({
        status: input.publicar
          ? "publicado"
          : input.acao === "rejeitou"
            ? "rejeitado"
            : "encerrado_sem_aviso",
      })
      .where(eq(s.evento.id, id));
    return { ok: true, publicado: input.publicar };
  });
}
