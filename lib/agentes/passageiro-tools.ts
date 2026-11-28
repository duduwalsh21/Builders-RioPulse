import { and, eq, gt, inArray, lte } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { preverChegadas as preverMotor } from "@/lib/motor/previsao";
import type { Context, EngineState } from "@/lib/motor/types";
import type { Rede, Trecho } from "@/lib/transporte/types";
import { intervaloProgramado, normalizar } from "@/lib/transporte/rotas";
import { aplicarImpactos, type ImpactoDemo } from "@/lib/demo/cenarios";
export { buscarDestino } from "@/lib/transporte/destino";
export { rotas } from "@/lib/transporte/rotas";
export const LINHAS_REPLAY = new Set(["629", "557", "483", "867", "863"]);
export function preverChegadas(
  t: Trecho,
  rede: Rede,
  state: EngineState,
  context: Context,
  impactos: ImpactoDemo[] = [],
) {
  if (LINHAS_REPLAY.has(t.linha)) {
    const p = aplicarImpactos(
      preverMotor(state, t.embarque.stop_id, context, t.linha),
      impactos,
    ).find((p) => normalizar(p.destino) === normalizar(t.sentido));
    return {
      linha: t.linha,
      ponto: t.embarque.stop_id,
      origem: p?.atraso_simulado_min
        ? "GPS + atraso simulado"
        : "GPS do replay",
      minutos: p
        ? Math.max(
            0,
            Math.ceil((p.chegada_prevista - state.processado) / 60000),
          )
        : null,
      intervalo: null,
      observado_em: new Date(state.processado).toISOString(),
      texto: p
        ? `Estimativa: ${Math.max(0, Math.ceil((p.chegada_prevista - state.processado) / 60000))} min${p.atraso_simulado_min ? ` (inclui +${p.atraso_simulado_min} min simulados)` : ""}`
        : "Sem previsão GPS disponível neste sentido",
    };
  }
  const p = rede.padroes.find((p) => p.id === t.padrao)!;
  const f = intervaloProgramado(
    p,
    t.indice,
    new Date(state.processado),
    rede.calendarios,
  );
  return {
    linha: t.linha,
    ponto: t.embarque.stop_id,
    origem: "programado GTFS" as const,
    minutos: null,
    intervalo: f,
    observado_em: new Date(state.processado).toISOString(),
    texto: f
      ? `Programado: intervalo de ${f.minimo_min === f.maximo_min ? f.minimo_min : `${f.minimo_min}–${f.maximo_min}`} min`
      : "Sem intervalo programado nesta faixa",
  };
}
export async function avisosAtivos(linhas: string[], state: EngineState) {
  if (!linhas.length) return [];
  return db
    .select({
      id: s.aviso.id,
      linha: s.aviso.servico,
      texto: s.aviso.texto,
      origem: s.evento.origem,
      valido_ate: s.aviso.valido_ate,
    })
    .from(s.aviso)
    .innerJoin(s.evento, eq(s.aviso.evento_id, s.evento.id))
    .where(
      and(
        eq(s.evento.rodada_id, state.rodada),
        eq(s.aviso.status, "ativo"),
        inArray(s.aviso.servico, linhas),
        lte(s.aviso.valido_de, new Date(state.processado)),
        gt(s.aviso.valido_ate, new Date(state.processado)),
      ),
    );
}
