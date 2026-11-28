import { and, eq, lte } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { ferramentasDoEvento } from "@/lib/motor/ferramentas";
import { tipico } from "@/lib/motor/contexto";
import { faixa15 } from "@/lib/motor/tempo";
import { preverChegadas } from "@/lib/motor/previsao";
import { snapshotEvento } from "@/lib/motor/repository";
import { carregarRede } from "@/lib/transporte/rede";
import { aplicarImpactos } from "@/lib/demo/cenarios";

export const ferramentas = [
  "resumir_evento",
  "posicoes_linha",
  "qualidade_gps",
  "intervalo_tipico",
  "prever_chegadas",
  "pontos_a_frente",
  "outras_linhas",
  "embarques_viagem",
] as const;
export type Ferramenta = (typeof ferramentas)[number];
export type Entrada = { veiculo: string | null; ponto: string | null };
export type Passo = {
  ferramenta: Ferramenta;
  entrada: Entrada;
  resumo: string;
  resultado: unknown;
  horario: string;
  as_of: string;
  rodada: string;
};
export type ContextoInvestigacao = {
  rodada: string;
  as_of: string;
  pontos: string[];
  linhas: string[];
  veiculos: string[];
  dados: Record<string, unknown>;
};
/** Materializa somente saídas compactas; o contexto fica congelado no mesmo corte do GPS. */
export async function prepararFerramentas(
  snapshot: Awaited<ReturnType<typeof snapshotEvento>>,
): Promise<ContextoInvestigacao> {
  const { event, state, context } = snapshot,
    base = ferramentasDoEvento(event, state, context, snapshot.impactos);
  const vehicles = Object.values(state.veiculos).filter(
    (v) => v.servico === event.servico,
  );
  const rede = await carregarRede();
  const rows = await db
    .select()
    .from(s.validacaoSintetica)
    .where(
      and(
        eq(s.validacaoSintetica.servico, event.servico || ""),
        lte(s.validacaoSintetica.disponivel_em, new Date(state.processado)),
      ),
    );
  const dados: Record<string, unknown> = {};
  const resumo = base.resumirEvento();
  const evidencia = event.evidencia as Record<string, unknown>;
  const ultima = resumo.passagens.at(-1);
  dados.resumir_evento = {
    evento: resumo.evento,
    observado_ate: resumo.observado_ate,
    rodada: resumo.rodada,
    ponto: resumo.ponto,
    passagens: resumo.passagens,
    fatos_numericos: {
      ultima_passagem: ultima?.instante ?? null,
      intervalo_observado_min:
        typeof evidencia.intervalo_s === "number"
          ? Math.round(evidencia.intervalo_s / 6) / 10
          : null,
      intervalo_tipico_min:
        typeof evidencia.mediana_s === "number"
          ? Math.round(evidencia.mediana_s / 6) / 10
          : null,
    },
    proximas: resumo.proximas,
    limites: resumo.limites,
    intervalo_tipico:
      event.stop_id && event.shape_id
        ? tipico(
            context.intervalos[`${event.shape_id}|${event.stop_id}`],
            faixa15(new Date(state.processado)),
          )
        : null,
  };
  dados.posicoes_linha = vehicles.map((v) => ({
    veiculo: v.id,
    lat: v.lat,
    lon: v.lon,
    shape: v.shape,
    ocorrido_em: new Date(v.instante).toISOString(),
    disponivel_em: new Date(v.recebido).toISOString(),
    gps_idade_s: Math.round((state.processado - v.instante) / 1000),
  }));
  for (const v of vehicles) {
    dados[`qualidade_gps:${v.id}`] = {
      veiculo: v.id,
      idade_s: Math.round((state.processado - v.instante) / 1000),
      sem_tracado_valido: !v.shape,
      ausente_ou_desatualizado: state.processado - v.instante > 300000,
      afastamento_m: Math.round(v.off),
      registros_ruins: v.ruins,
      registros_atrasados: v.atrasados,
      origem: state.cenario === "real" ? "real" : "cenario_com_falha_simulada",
    };
    const relevant = rows.filter((r) => {
      const parts = r.id.split("|");
      return (
        r.id_veiculo === v.id &&
        parts[2] === v.shape &&
        Number(parts[3]) === v.volta
      );
    });
    dados[`embarques_viagem:${v.id}`] = {
      veiculo: v.id,
      viagem_inferida: { shape: v.shape, volta: v.volta },
      embarques: relevant.length,
      ocorrido_em: relevant.at(-1)?.ocorrido_em ?? null,
      disponivel_em: relevant.at(-1)?.disponivel_em ?? null,
      origem: "sintetica",
      ressalva:
        "Dados sintéticos derivados do GPS, sem confirmação independente. Demanda simulada de embarques; não é lotação nem integração real com Jaé. Contagem apenas na parte observada da viagem inferida.",
    };
  }
  const lines = new Set<string>();
  for (const stop of base.pontosPermitidos) {
    dados[`intervalo_tipico:${stop}`] = Object.values(context.shapes)
      .filter(
        (sh) =>
          sh.servico === event.servico &&
          sh.pontos.some((p) => p.stop_id === stop),
      )
      .map((sh) => ({
        shape: sh.shape_id,
        destino: sh.destino,
        tipico: tipico(
          context.intervalos[`${sh.shape_id}|${stop}`],
          faixa15(new Date(state.processado)),
        ),
      }));
    dados[`prever_chegadas:${stop}`] = aplicarImpactos(
      preverChegadas(state, stop, context, event.servico ?? undefined),
      snapshot.impactos,
    );
    const options = rede.padroes
      .filter((p) => p.pontos.some((x) => x.id === stop))
      .map((p) => ({ linha: p.linha, destino: p.destino }));
    options.forEach((p) => lines.add(p.linha));
    dados[`outras_linhas:${stop}`] = options;
  }
  const shape = event.shape_id ? context.shapes[event.shape_id] : null;
  const idx = shape?.pontos.findIndex((p) => p.stop_id === event.stop_id) ?? -1;
  const along = event.id_veiculo
    ? state.veiculos[event.id_veiculo]?.along
    : undefined;
  dados.pontos_a_frente =
    shape?.pontos
      .filter((p, i) =>
        event.stop_id ? i > idx : along !== undefined && p.distancia_m > along,
      )
      .slice(0, 12)
      .map((p) => context.stops[p.stop_id]) ?? [];
  return {
    rodada: state.rodada,
    as_of: new Date(state.processado).toISOString(),
    pontos: base.pontosPermitidos,
    linhas: [...lines],
    veiculos: vehicles.map((v) => v.id),
    dados,
  };
}
export function executarFerramenta(
  c: ContextoInvestigacao,
  nome: Ferramenta,
  entrada: Entrada,
): Passo {
  const suffix = ["qualidade_gps", "embarques_viagem"].includes(nome)
    ? entrada.veiculo
    : ["intervalo_tipico", "prever_chegadas", "outras_linhas"].includes(nome)
      ? entrada.ponto
      : null;
  const key = suffix ? `${nome}:${suffix}` : nome;
  const resultado = c.dados[key] ?? {
    erro: "Entrada fora do contexto permitido. Escolha um veículo ou ponto retornado pelas ferramentas.",
  };
  return {
    ferramenta: nome,
    entrada,
    resultado,
    resumo: JSON.stringify(resultado).slice(0, 900),
    horario: new Date().toISOString(),
    as_of: c.as_of,
    rodada: c.rodada,
  };
}
