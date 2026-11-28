import { montaTracado } from "./geo";
import type { Context, Typical } from "./types";

type Input = {
  trajetos: {
    shape_id: string;
    servico: string;
    destino: string;
    geometria: { lat: number; lon: number }[];
  }[];
  pontos: { stop_id: string; nome: string; lat: number; lon: number }[];
  pontosTrajeto: {
    shape_id: string;
    sequencia: number;
    stop_id: string;
    distancia_m: number;
  }[];
  tempos: (Typical & {
    shape_id: string;
    de_stop: string;
    para_stop: string;
  })[];
  intervalos: (Typical & { stop_id: string; shape_id: string })[];
};
export function criarContexto(d: Input): Context {
  const c: Context = { shapes: {}, stops: {}, tempos: {}, intervalos: {} };
  for (const p of d.pontos) c.stops[p.stop_id] = p;
  for (const t of d.trajetos)
    c.shapes[t.shape_id] = {
      ...t,
      tracado: montaTracado(t.geometria),
      pontos: d.pontosTrajeto
        .filter((p) => p.shape_id === t.shape_id)
        .sort((a, b) => a.sequencia - b.sequencia),
    };
  for (const t of d.tempos)
    (c.tempos[`${t.shape_id}|${t.de_stop}|${t.para_stop}`] ??= []).push(t);
  for (const t of d.intervalos)
    (c.intervalos[`${t.shape_id}|${t.stop_id}`] ??= []).push(t);
  return c;
}

/** Faixa com >=3 amostras; depois mediana conjunta, sem inventar amostras ausentes. */
export function tipico(
  rows: Typical[] | undefined,
  faixa: number,
): (Typical & { fallback: boolean }) | null {
  if (!rows?.length) return null;
  const exact = rows.find((r) => r.faixa_15min === faixa && r.amostras >= 3);
  if (exact) return { ...exact, fallback: false };
  const pooled = rows.find((r) => r.faixa_15min === -1);
  if (pooled) return { ...pooled, fallback: true };
  // Compatibilidade com uma carga antiga: mediana ponderada das medianas das faixas.
  const sorted = rows
    .filter((r) => r.mediana_s > 0)
    .toSorted((a, b) => a.mediana_s - b.mediana_s);
  const total = sorted.reduce((n, r) => n + r.amostras, 0);
  let sum = 0;
  for (const r of sorted) {
    sum += r.amostras;
    if (sum >= total / 2) return { ...r, amostras: total, fallback: true };
  }
  return null;
}
