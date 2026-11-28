import { dentroDoMunicipio, projeta, xy } from "./geo";
import { aplicarFalha } from "./sintetico";
import { detectar, REGRAS } from "./detector";
import type {
  Cenario,
  Context,
  EngineState,
  Fault,
  Gps,
  Passage,
  Validation,
  Vehicle,
} from "./types";

export const INICIO_DADOS = Date.parse("2026-11-21T13:00:00Z");
export const FIM_REPLAY = Date.parse("2026-11-21T14:31:00Z");
export const PASSO_MS = 30_000;
export function disponivelEm(g: Gps) {
  return Math.max(g.minuto_utc + 60_000, g.datetime + 1);
}
export function novoEstado(
  rodada: string,
  cenario: Cenario = "real",
): EngineState {
  return {
    versao: 1,
    rodada,
    cenario,
    processado: INICIO_DADOS,
    veiculos: {},
    passagens: [],
    eventos: {},
    validacoes: [],
    ultimoGpsId: 0,
    registros: 0,
    descartados: 0,
  };
}

function recebe(state: EngineState, g: Gps, c: Context) {
  state.registros++;
  state.ultimoGpsId = Math.max(state.ultimoGpsId, g.id);
  const old = state.veiculos[g.id_veiculo];
  if (
    !dentroDoMunicipio(g.lat, g.lon) ||
    g.datetime < g.minuto_utc - 600_000 ||
    g.datetime > g.minuto_utc + 120_000
  ) {
    state.descartados++;
    if (old) old.ruins++;
    return;
  }
  if (old && g.datetime <= old.instante) {
    old.atrasados++;
    state.descartados++;
    return;
  }
  const available = disponivelEm(g);
  const shape = g.shape_id ? c.shapes[g.shape_id] : null;
  const same = old?.shape === g.shape_id;
  const v: Vehicle = old ?? {
    id: g.id_veiculo,
    servico: g.servico,
    shape: null,
    instante: 0,
    recebido: 0,
    lat: g.lat,
    lon: g.lon,
    along: 0,
    off: 9999,
    volta: 0,
    anterior: null,
    visitados: [],
    recente: [],
    foraDesde: null,
    foraRegistros: 0,
    semShapeDesde: null,
    ruins: 0,
    atrasados: 0,
  };
  if (!same) {
    v.volta++;
    v.anterior = null;
    v.visitados = [];
    v.recente = [];
    v.foraDesde = null;
    v.foraRegistros = 0;
  }
  v.servico = g.servico;
  v.shape = shape?.shape_id ?? null;
  v.instante = g.datetime;
  v.recebido = available;
  v.lat = g.lat;
  v.lon = g.lon;
  if (!shape) {
    v.semShapeDesde ??= available;
    v.anterior = null;
    v.off = 9999;
    state.veiculos[v.id] = v;
    return;
  }
  v.semShapeDesde = null;
  const [x, y] = xy(g.lat, g.lon);
  const projection = projeta(x, y, shape.tracado, same ? v.along : null);
  v.off = Number.isFinite(projection.afastamento)
    ? projection.afastamento
    : 9999;
  if (v.off > 60) {
    if (v.off > REGRAS.desvioM) {
      v.foraDesde ??= available;
      v.foraRegistros++;
    } else {
      v.foraDesde = null;
      v.foraRegistros = 0;
    }
    v.anterior = null;
    state.veiculos[v.id] = v;
    return;
  }
  v.foraDesde = null;
  v.foraRegistros = 0;
  if (same && projection.dist < v.along - 400) {
    v.volta++;
    v.visitados = [];
    v.anterior = null;
    v.recente = [];
  }
  const previous = v.anterior;
  if (
    previous &&
    g.datetime - previous.instante > 0 &&
    g.datetime - previous.instante <= 90_000 &&
    projection.dist - previous.along > 0 &&
    projection.dist - previous.along <= 1500
  ) {
    for (const p of shape.pontos) {
      if (
        p.distancia_m <= previous.along ||
        p.distancia_m > projection.dist ||
        v.visitados.includes(p.sequencia)
      )
        continue;
      v.visitados.push(p.sequencia);
      const fraction =
        (p.distancia_m - previous.along) / (projection.dist - previous.along);
      const passage: Passage = {
        chave: `${v.id}|${shape.shape_id}|${v.volta}|${p.sequencia}`,
        id_veiculo: v.id,
        servico: shape.servico,
        shape_id: shape.shape_id,
        stop_id: p.stop_id,
        sequencia: p.sequencia,
        volta: v.volta,
        instante:
          Math.round(
            (previous.instante + fraction * (g.datetime - previous.instante)) /
              1000,
          ) * 1000,
        disponivel_em: Math.max(previous.disponivel, available),
      };
      state.passagens.push(passage);
    }
  }
  v.along = projection.dist;
  v.anterior = {
    instante: g.datetime,
    along: projection.dist,
    disponivel: available,
  };
  v.recente = v.recente.filter((p) => p.t >= g.datetime - 180_000);
  v.recente.push({ t: g.datetime, d: projection.dist });
  state.veiculos[v.id] = v;
}

/** Relógio canônico de 30 s: resultados independentes da frequência de polling. Muta apenas state. */
export function avancar(
  state: EngineState,
  gps: Gps[],
  validations: Validation[],
  faults: Fault[],
  until: number,
  c: Context,
  threshold = REGRAS.confiancaMin,
): EngineState {
  const end = Math.min(FIM_REPLAY, Math.floor(until / PASSO_MS) * PASSO_MS);
  if (end <= state.processado) return state;
  const records = gps
    .filter((g) => disponivelEm(g) > state.processado && disponivelEm(g) <= end)
    .sort(
      (a, b) =>
        disponivelEm(a) - disponivelEm(b) ||
        a.datetime - b.datetime ||
        a.id - b.id,
    );
  const vals = validations
    .filter((v) => v.disponivel_em > state.processado && v.disponivel_em <= end)
    .sort(
      (a, b) => a.disponivel_em - b.disponivel_em || a.id.localeCompare(b.id),
    );
  let i = 0,
    j = 0;
  for (let T = state.processado + PASSO_MS; T <= end; T += PASSO_MS) {
    while (i < records.length && disponivelEm(records[i]) <= T) {
      const g = aplicarFalha(
        records[i++],
        faults,
        state.cenario === "falhas_sinteticas",
      );
      if (g) recebe(state, g, c);
    }
    while (j < vals.length && vals[j].disponivel_em <= T)
      state.validacoes.push(vals[j++]);
    state.validacoes = state.validacoes.filter(
      (v) => v.disponivel_em > T - 900_000,
    );
    state.processado = T;
    detectar(state, c, T, threshold);
  }
  return state;
}
