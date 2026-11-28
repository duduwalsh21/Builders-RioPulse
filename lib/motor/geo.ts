// Geometria do traçado: porte fiel de tools/organizadores/chegadas_observadas.py
// (xy, carrega_gtfs/shapes, projeta, pontos_no_shape). Mesma projeção plana, mesmas janelas e
// limites, para que a ordem e a distância dos pontos batam com as chegadas observadas.

const LAT0 = -22.9;
const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const KY = 110540;

/** Afastamento máximo do traçado para um registro de GPS contar como "no traçado", em metros. */
export const AFASTAMENTO_MAX_GPS_M = 60;
/** Afastamento máximo para um ponto (parada) entrar no traçado, em metros. */
export const AFASTAMENTO_MAX_PONTO_M = 80;

/** Caixa que contém o município do Rio de Janeiro (WGS84). Fora dela o registro é descartado. */
export const CAIXA_MUNICIPIO = {
  latMin: -23.09,
  latMax: -22.74,
  lonMin: -43.8,
  lonMax: -43.09,
} as const;

export function dentroDoMunicipio(lat: number, lon: number): boolean {
  const c = CAIXA_MUNICIPIO;
  return (
    lat >= c.latMin && lat <= c.latMax && lon >= c.lonMin && lon <= c.lonMax
  );
}

/** Projeção plana local em metros (equiretangular em torno de LAT0). */
export function xy(lat: number, lon: number): [number, number] {
  return [(lon + 43.2) * KX, (lat - LAT0) * KY];
}

export type Tracado = { x: number[]; y: number[]; d: number[] };

/** Monta o traçado projetado a partir dos pontos do shapes.txt já ordenados por sequência. */
export function montaTracado(pontos: { lat: number; lon: number }[]): Tracado {
  const x: number[] = [];
  const y: number[] = [];
  const d: number[] = [];
  let acumulado = 0;
  for (let i = 0; i < pontos.length; i++) {
    const [px, py] = xy(pontos[i].lat, pontos[i].lon);
    if (i > 0) acumulado += Math.hypot(px - x[i - 1], py - y[i - 1]);
    x.push(px);
    y.push(py);
    d.push(acumulado);
  }
  return { x, y, d };
}

export type Projecao = { dist: number; afastamento: number };

/**
 * Distância ao longo do traçado do ponto mais próximo de (px, py).
 * Com `prev`, procura primeiro dentro de [prev + janela[0], prev + janela[1]] e só aceita se o
 * afastamento ali for de até 60 m; senão usa o mais próximo do traçado inteiro.
 */
export function projeta(
  px: number,
  py: number,
  t: Tracado,
  prev: number | null = null,
  janela: [number, number] = [-150, 2500],
): Projecao {
  const n = t.x.length - 1;
  let melhorGlobal = -1;
  let offGlobal = Infinity;
  let alongGlobal = 0;
  let melhorJanela = -1;
  let offJanela = Infinity;
  let alongJanela = 0;
  for (let i = 0; i < n; i++) {
    const ax = t.x[i];
    const ay = t.y[i];
    const vx = t.x[i + 1] - ax;
    const vy = t.y[i + 1] - ay;
    let L2 = vx * vx + vy * vy;
    if (L2 === 0) L2 = 1e-9;
    const f = Math.min(1, Math.max(0, ((px - ax) * vx + (py - ay) * vy) / L2));
    const off = Math.hypot(px - (ax + f * vx), py - (ay + f * vy));
    const along = t.d[i] + f * Math.sqrt(L2);
    if (off < offGlobal) {
      offGlobal = off;
      alongGlobal = along;
      melhorGlobal = i;
    }
    if (
      prev !== null &&
      along >= prev + janela[0] &&
      along <= prev + janela[1] &&
      off < offJanela
    ) {
      offJanela = off;
      alongJanela = along;
      melhorJanela = i;
    }
  }
  if (
    prev !== null &&
    melhorJanela >= 0 &&
    offJanela <= AFASTAMENTO_MAX_GPS_M
  ) {
    return { dist: alongJanela, afastamento: offJanela };
  }
  if (melhorGlobal < 0) return { dist: 0, afastamento: Infinity };
  return { dist: alongGlobal, afastamento: offGlobal };
}

export type PontoNoTracado = {
  sequencia: number;
  stop_id: string;
  distancia_m: number;
};

/**
 * Pontos de uma viagem, na ordem do stop_times.txt, com a distância ao longo do traçado.
 * Descarta ponto sem coordenada, a mais de 80 m do traçado, ou que não avança no traçado.
 */
export function pontosNoTracado(
  sequencia: { sequencia: number; stop_id: string }[],
  coordenadas: Map<string, { lat: number; lon: number }>,
  t: Tracado,
): PontoNoTracado[] {
  const ordenada = [...sequencia].sort((a, b) => a.sequencia - b.sequencia);
  const saida: PontoNoTracado[] = [];
  let prev: number | null = null;
  for (const p of ordenada) {
    const c = coordenadas.get(p.stop_id);
    if (!c) continue;
    const [px, py] = xy(c.lat, c.lon);
    const { dist, afastamento } = projeta(px, py, t, prev, [-50, 6000]);
    if (afastamento > AFASTAMENTO_MAX_PONTO_M) continue;
    if (prev !== null && dist <= prev) continue;
    saida.push({
      sequencia: p.sequencia,
      stop_id: p.stop_id,
      distancia_m: dist,
    });
    prev = dist;
  }
  return saida;
}
