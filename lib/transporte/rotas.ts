import type { Calendario, Destino, Padrao, Rede, Rota, Trecho } from "./types";

export const LIMITES_CAMINHADA = { inicio: 400, troca: 300, fim: 600 };
export const normalizar = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function distancia(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
) {
  const rad = Math.PI / 180,
    x =
      Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
      Math.cos(a.lat * rad) *
        Math.cos(b.lat * rad) *
        Math.sin(((a.lon - b.lon) * rad) / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(Math.max(0, 1 - x)));
}
export function calendarioAtivo(c: Calendario | undefined, date: Date) {
  if (!c) return false;
  const key = date.toISOString().slice(0, 10).replaceAll("-", "");
  return c.excecoes[key]
    ? c.excecoes[key] === 1
    : key >= c.inicio && key <= c.fim && c.dias[date.getUTCDay()] === 1;
}
/** Intervalos, nunca horários exatos: frequencies exact_times=0. Inclui serviço após meia-noite. */
export function intervaloProgramado(
  p: Padrao,
  indice: number,
  agora: Date,
  calendarios: Calendario[],
) {
  const rio = new Date(agora.getTime() - 3 * 3600000);
  const segundos =
    rio.getUTCHours() * 3600 + rio.getUTCMinutes() * 60 + rio.getUTCSeconds();
  const offset = p.pontos[indice]?.offset ?? 0;
  const current = p.frequencias.filter((f) =>
    [0, 1].some(
      (d) =>
        calendarioAtivo(
          calendarios.find((c) => c.id === f.servico),
          new Date(rio.getTime() - d * 86400000),
        ) &&
        segundos + d * 86400 >= f.inicio + offset &&
        segundos + d * 86400 < f.fim + offset,
    ),
  );
  return current.length
    ? {
        minimo_min: Math.round(
          Math.min(...current.map((f) => f.intervalo)) / 60,
        ),
        maximo_min: Math.round(
          Math.max(...current.map((f) => f.intervalo)) / 60,
        ),
        origem: "programado" as const,
      }
    : null;
}
/** Todas as combinações de linha/sentido diretas e com uma troca. Para a mesma
 * combinação, conserva o percurso de menor duração programada + caminhada;
 * não corta por quantidade de resultados. Caminhadas são geodésicas, não viárias. */
export function rotas(
  rede: Rede,
  origem: string,
  destino: Destino,
  agora: Date,
): Rota[] {
  const stops = new Map(rede.pontos.map((p) => [p.stop_id, p]));
  const source = stops.get(origem);
  if (!source) return [];
  const start = new Map(
    rede.pontos
      .map((p) => [p.stop_id, distancia(source, p)])
      .filter(([, d]) => Number(d) <= LIMITES_CAMINHADA.inicio) as [
      string,
      number,
    ][],
  );
  const end = new Map(
    rede.pontos
      .map((p) => [p.stop_id, distancia(destino, p)])
      .filter(([, d]) => Number(d) <= LIMITES_CAMINHADA.fim) as [
      string,
      number,
    ][],
  );
  const patterns = rede.padroes.filter((p) => p.pontos.length > 1);
  type Place = { p: Padrao; i: number };
  const toDestination = new Map<string, Place[]>();
  for (const p of patterns)
    for (let i = 0; i < p.pontos.length - 1; i++) {
      if (!p.pontos.slice(i + 1).some((s) => end.has(s.id))) continue;
      const id = p.pontos[i].id;
      if (!toDestination.has(id)) toDestination.set(id, []);
      toDestination.get(id)!.push({ p, i });
    }
  const neighbors = new Map<string, { id: string; d: number }[]>();
  function transfers(id: string) {
    if (!neighbors.has(id)) {
      const from = stops.get(id)!;
      neighbors.set(
        id,
        [...toDestination.keys()]
          .map((k) => ({ id: k, d: distancia(from, stops.get(k)!) }))
          .filter((x) => x.d <= LIMITES_CAMINHADA.troca),
      );
    }
    return neighbors.get(id)!;
  }
  function segment(p: Padrao, a: number, b: number): Trecho {
    return {
      padrao: p.id,
      linha: p.linha,
      sentido: p.destino,
      embarque: stops.get(p.pontos[a].id)!,
      desembarque: stops.get(p.pontos[b].id)!,
      indice: a,
      minutos_programados: Math.max(
        0,
        (p.pontos[b].offset - p.pontos[a].offset) / 60,
      ),
    };
  }
  const best = new Map<string, Rota>();
  const score = (r: Rota) =>
    r.minutos_programados +
    (r.caminhada_inicial_m +
      r.caminhada_final_m +
      (r.baldeacao?.caminhada_m ?? 0)) /
      75;
  function put(
    trechos: Trecho[],
    initial: number,
    final: number,
    walk: number,
  ) {
    const id = trechos.map((t) => t.padrao).join(">");
    const r: Rota = {
      id,
      linhas: trechos.map((t) => t.linha),
      trechos,
      caminhada_inicial_m: Math.round(initial),
      caminhada_final_m: Math.round(final),
      minutos_programados: Math.ceil(
        trechos.reduce((n, t) => n + t.minutos_programados, 0),
      ),
      baldeacao:
        trechos.length === 2
          ? {
              desembarque: trechos[0].desembarque,
              embarque: trechos[1].embarque,
              caminhada_m: Math.round(walk),
              caminhada_min: Math.ceil(walk / 75),
            }
          : null,
    };
    if (!best.has(id) || score(r) < score(best.get(id)!)) best.set(id, r);
  }
  for (const p of patterns)
    for (let a = 0; a < p.pontos.length - 1; a++) {
      const initial = start.get(p.pontos[a].id);
      if (
        initial === undefined ||
        !intervaloProgramado(p, a, agora, rede.calendarios)
      )
        continue;
      for (let b = a + 1; b < p.pontos.length; b++) {
        const final = end.get(p.pontos[b].id);
        const first = segment(p, a, b);
        if (final !== undefined) put([first], initial, final, 0);
        for (const near of transfers(p.pontos[b].id))
          for (const { p: q, i: c } of toDestination.get(near.id)!) {
            if (q.route_id === p.route_id) continue;
            const transferAt = new Date(
              agora.getTime() +
                (first.minutos_programados + near.d / 75) * 60000,
            );
            if (!intervaloProgramado(q, c, transferAt, rede.calendarios))
              continue;
            for (let d = c + 1; d < q.pontos.length; d++) {
              const last = end.get(q.pontos[d].id);
              if (last !== undefined)
                put([first, segment(q, c, d)], initial, last, near.d);
            }
          }
      }
    }
  return [...best.values()].sort(
    (a, b) =>
      a.trechos.length - b.trechos.length ||
      score(a) - score(b) ||
      a.id.localeCompare(b.id),
  );
}
export function buscarNoGtfs(rede: Rede, texto: string): Destino[] {
  const q = normalizar(texto);
  if (q.length < 3) return [];
  const matches = rede.pontos.filter((p) => normalizar(p.nome).includes(q));
  matches.sort(
    (a, b) =>
      Number(normalizar(b.nome) === q) - Number(normalizar(a.nome) === q) ||
      a.nome.localeCompare(b.nome) ||
      a.stop_id.localeCompare(b.stop_id),
  );
  // Mesmo nome pode representar dois lados da rua: mantém todas as opções para confirmação.
  return matches.map((p) => ({ ...p, origem: "GTFS" as const }));
}
