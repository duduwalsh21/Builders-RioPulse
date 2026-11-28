import { faixa15 } from "./tempo";
import { tipico } from "./contexto";
import type { Context, EngineState, Prediction, Vehicle } from "./types";

export function preverVeiculo(
  v: Vehicle | undefined,
  stopId: string,
  T: number,
  c: Context,
): Prediction | null {
  if (!v?.shape || T - v.instante > 300_000 || v.instante >= T || v.off > 60)
    return null;
  const shape = c.shapes[v.shape];
  if (!shape) return null;
  const target = shape.pontos.findIndex(
    (p) => p.stop_id === stopId && p.distancia_m > v.along,
  );
  if (target < 0) return null;
  const next = shape.pontos.findIndex((p) => p.distancia_m > v.along);
  let seconds = 0,
    samples = Infinity,
    usedHistory = false,
    fallback = false;
  const first = v.recente[0],
    last = v.recente.at(-1);
  const speed =
    first && last && last.t > first.t
      ? (last.d - first.d) / ((last.t - first.t) / 1000)
      : 0;
  const safeSpeed = Math.max(8 / 3.6, Math.min(40 / 3.6, speed || 15 / 3.6));
  for (let i = next; i <= target; i++) {
    const end = shape.pontos[i],
      start = shape.pontos[i - 1];
    const from = Math.max(v.along, start?.distancia_m ?? 0);
    const remaining = end.distancia_m - from;
    const whole = end.distancia_m - (start?.distancia_m ?? 0);
    const typical = start
      ? tipico(
          c.tempos[`${v.shape}|${start.stop_id}|${end.stop_id}`],
          faixa15(new Date(v.instante + seconds * 1000)),
        )
      : null;
    if (typical && whole > 0) {
      seconds += (typical.mediana_s * remaining) / whole;
      samples = Math.min(samples, typical.amostras);
      usedHistory = true;
      fallback ||= typical.fallback;
    } else {
      seconds += remaining / safeSpeed;
      fallback = true;
    }
  }
  if (!Number.isFinite(seconds)) return null;
  return {
    id_veiculo: v.id,
    servico: shape.servico,
    destino: shape.destino,
    shape_id: v.shape,
    stop_id: stopId,
    feita_em: T,
    chegada_prevista: Math.max(
      T,
      Math.round((v.instante + seconds * 1000) / 1000) * 1000,
    ),
    metodo: usedHistory
      ? fallback
        ? "historico_com_fallback"
        : "historico_por_faixa"
      : "distancia_no_tracado_e_velocidade",
    amostras: Number.isFinite(samples) ? samples : 0,
  };
}

export function preverChegadas(
  state: EngineState,
  stop: string,
  c: Context,
  servico?: string,
  limite = 8,
): Prediction[] {
  return Object.values(state.veiculos)
    .flatMap((v) => {
      if (servico && v.servico !== servico) return [];
      const p = preverVeiculo(v, stop, state.processado, c);
      return p ? [p] : [];
    })
    .sort((a, b) => a.chegada_prevista - b.chegada_prevista)
    .slice(0, limite);
}
