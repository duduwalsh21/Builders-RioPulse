import type { Rede } from "./types";
import { normalizar } from "./rotas";

export function linhasDoPonto(rede: Rede, stopId: string) {
  const linhas = new Map<string, { linha: string; destinos: string[] }>();
  for (const p of rede.padroes) {
    if (!p.pontos.some((s) => s.id === stopId)) continue;
    const item = linhas.get(p.linha) ?? { linha: p.linha, destinos: [] };
    if (!item.destinos.includes(p.destino)) item.destinos.push(p.destino);
    linhas.set(p.linha, item);
  }
  return [...linhas.values()].sort((a, b) =>
    a.linha.localeCompare(b.linha, "pt-BR", { numeric: true }),
  );
}
export function consultarPontos(
  rede: Rede,
  query: string,
  selecionado?: string,
) {
  const terms = normalizar(query).split(" ").filter(Boolean);
  const encontrados = rede.pontos
    .filter((p) =>
      terms.every((t) => normalizar(`${p.nome} ${p.stop_id}`).includes(t)),
    )
    .sort(
      (a, b) =>
        Number(b.stop_id === selecionado) - Number(a.stop_id === selecionado) ||
        a.nome.localeCompare(b.nome, "pt-BR") ||
        a.stop_id.localeCompare(b.stop_id),
    );
  return {
    total: encontrados.length,
    pontos: encontrados
      .slice(0, 30)
      .map((p) => ({ ...p, linhas: linhasDoPonto(rede, p.stop_id) })),
    selecionado: rede.pontos.find((p) => p.stop_id === selecionado)
      ? {
          ...rede.pontos.find((p) => p.stop_id === selecionado)!,
          linhas: linhasDoPonto(rede, selecionado!),
        }
      : null,
  };
}
export type ConsultaPontos = ReturnType<typeof consultarPontos>;
export type PontoCatalogo = ConsultaPontos["pontos"][number];
