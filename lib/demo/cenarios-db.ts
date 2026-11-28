import { and, eq, isNull } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { contextoDb, tick } from "@/lib/motor/repository";
import { preverChegadas } from "@/lib/motor/previsao";
import { FIM_REPLAY } from "@/lib/motor/engine";
import {
  CENARIOS_DEMO,
  REGRA_CENARIO,
  PONTO_CENARIOS,
  evidenciaCenario,
  impactosAtivos,
  type CodigoCenario,
} from "./cenarios";
export async function carregarImpactos(rodada: string, agora: number) {
  const rows = await db
    .select()
    .from(s.evento)
    .where(
      and(
        eq(s.evento.rodada_id, rodada),
        eq(s.evento.regra, REGRA_CENARIO),
        isNull(s.evento.resolvido_em),
      ),
    );
  return impactosAtivos(rows, agora, rodada);
}
export async function acionarCenario(
  codigo: CodigoCenario,
  acao: "ativar" | "encerrar",
) {
  await tick();
  const context = await contextoDb();
  const preset = CENARIOS_DEMO.find((c) => c.id === codigo)!;
  return db.transaction(async (tx) => {
    const [clock] = await tx
      .select()
      .from(s.relogio)
      .where(eq(s.relogio.id, 1))
      .for("update");
    if (!clock.estado)
      throw new HttpError(409, "Inicie o replay antes de carregar um cenário.");
    const chave = `${clock.rodada_id}|${REGRA_CENARIO}|${codigo}`;
    const [old] = await tx
      .select()
      .from(s.evento)
      .where(eq(s.evento.chave, chave));
    const T = clock.estado.processado;
    if (acao === "encerrar") {
      if (!old)
        throw new HttpError(
          404,
          "Este cenário ainda não foi ativado nesta rodada.",
        );
      if (old.resolvido_em) return { evento: old, ja_existia: true };
      const [event] = await tx
        .update(s.evento)
        .set({
          resolvido_em: new Date(T),
          status: ["publicado", "rejeitado", "encerrado_sem_aviso"].includes(
            old.status,
          )
            ? old.status
            : "expirado",
        })
        .where(eq(s.evento.id, old.id))
        .returning();
      await tx
        .update(s.aviso)
        .set({ status: "encerrado", valido_ate: new Date(T) })
        .where(eq(s.aviso.evento_id, old.id));
      return { evento: event, ja_existia: true };
    }
    if (old) return { evento: old, ja_existia: true };
    const shape = Object.values(context.shapes).find(
      (sh) =>
        sh.servico === "483" &&
        sh.destino.toLowerCase().includes("penha") &&
        sh.pontos.some((p) => p.stop_id === PONTO_CENARIOS),
    );
    if (!shape)
      throw new HttpError(
        503,
        "Carregue a linha 483 do replay para usar estes cenários.",
      );
    const next = preverChegadas(
      clock.estado,
      PONTO_CENARIOS,
      context,
      "483",
    ).find((p) => p.shape_id === shape.shape_id);
    if (codigo === "pane" && !next)
      throw new HttpError(
        409,
        "Não há ônibus da 483 com previsão neste momento. Avance o replay para simular uma pane.",
      );
    const evidencia = evidenciaCenario.parse({
      mock: true,
      codigo,
      titulo: preset.titulo,
      resumo: `CENÁRIO FICTÍCIO: ${preset.descricao} Atraso acrescentado: ${preset.atraso_min} min, por ${preset.duracao_min} min de replay.`,
      rodada: clock.rodada_id,
      origem: "sintetica",
      ocorrido_em: T,
      disponivel_em: T,
      observado_ate: T,
      fim_em: Math.min(T + preset.duracao_min * 60000, FIM_REPLAY),
      atraso_min: preset.atraso_min,
      stop_id: PONTO_CENARIOS,
      servico: "483",
      shape_id: shape.shape_id,
      veiculo_alvo: codigo === "pane" ? next!.id_veiculo : null,
      texto_aviso: preset.texto_aviso,
      ressalva:
        "Dados mockados pelo apresentador. Não é registro de acidente real nem conclusão do GPS. Atraso aplicado apenas como simulação; GPS e métricas de avaliação preservados.",
    });
    if (evidencia.fim_em <= T)
      throw new HttpError(
        409,
        "O replay terminou. Reinicie a demonstração para ativar cenários.",
      );
    const [event] = await tx
      .insert(s.evento)
      .values({
        chave,
        rodada_id: clock.rodada_id,
        origem: "sintetica",
        tipo: preset.tipo,
        servico: "483",
        shape_id: shape.shape_id,
        stop_id: PONTO_CENARIOS,
        id_veiculo: evidencia.veiculo_alvo,
        detectado_em: new Date(T),
        evidencia,
        confianca_regra: 1,
        elegivel_ia: true,
        regra: REGRA_CENARIO,
        status: "novo",
      })
      .returning();
    return { evento: event, ja_existia: false };
  });
}
