import { tool } from "ai";
import { z } from "zod";
import { preverChegadas } from "./previsao";
import type { Context, EngineState, Evidence } from "./types";
import { aplicarImpactos, type ImpactoDemo } from "@/lib/demo/cenarios";

type EventRef = {
  id: number;
  tipo: string;
  servico: string | null;
  shape_id: string | null;
  stop_id: string | null;
  id_veiculo: string | null;
  evidencia: unknown;
  origem: string;
  confianca_regra: number;
};
/** Snapshot causal: as ferramentas não publicam, alteram o relógio ou leem dados futuros. */
export function ferramentasDoEvento(
  event: EventRef,
  state: EngineState,
  context: Context,
  impactos: ImpactoDemo[] = [],
) {
  const allowed = [
    ...new Set(
      Object.values(context.shapes)
        .filter((s) =>
          event.shape_id
            ? s.shape_id === event.shape_id
            : s.servico === event.servico,
        )
        .flatMap((s) => s.pontos.map((p) => p.stop_id)),
    ),
  ];
  function validacoesRecentes(filter: { veiculo?: string; ponto?: string }) {
    const rows = state.validacoes.filter(
      (v) =>
        (!filter.veiculo || v.id_veiculo === filter.veiculo) &&
        (!filter.ponto || v.stop_id === filter.ponto),
    );
    return {
      origem: "sintetica",
      total_15min: rows.length,
      ressalva:
        "Embarques simulados derivados do GPS de referência; não são confirmação independente nem lotação.",
      recentes: rows.slice(-20).map((v) => ({
        veiculo: v.id_veiculo,
        linha: v.servico,
        ponto: v.stop_id,
        ocorrido_em: new Date(v.ocorrido_em).toISOString(),
        disponivel_em: new Date(v.disponivel_em).toISOString(),
      })),
    };
  }
  function resumirEvento() {
    return {
      evento: {
        id: event.id,
        tipo: event.tipo,
        linha: event.servico,
        origem: event.origem,
        confianca_regra: event.confianca_regra,
        evidencia: event.evidencia as Evidence,
      },
      observado_ate: new Date(state.processado).toISOString(),
      rodada: state.rodada,
      ponto: event.stop_id ? context.stops[event.stop_id] : null,
      passagens: state.passagens
        .filter(
          (p) =>
            (!event.servico || p.servico === event.servico) &&
            (!event.shape_id || p.shape_id === event.shape_id) &&
            (!event.stop_id || p.stop_id === event.stop_id) &&
            (event.stop_id ||
              !event.id_veiculo ||
              p.id_veiculo === event.id_veiculo),
        )
        .toSorted((a, b) => a.instante - b.instante)
        .slice(-8)
        .map((p) => ({
          veiculo: p.id_veiculo,
          instante: new Date(p.instante).toISOString(),
          disponivel_em: new Date(p.disponivel_em).toISOString(),
        })),
      proximas: event.stop_id
        ? aplicarImpactos(
            preverChegadas(
              state,
              event.stop_id,
              context,
              event.servico ?? undefined,
            ),
            impactos,
          ).slice(0, 4)
        : [],
      qualidade: Object.values(state.veiculos)
        .filter((v) => v.servico === event.servico)
        .slice(0, 20)
        .map((v) => ({
          veiculo: v.id,
          gps_idade_s: (state.processado - v.instante) / 1000,
          afastamento_m: Math.round(v.off),
          sem_tracado: !v.shape,
          descartados: v.ruins + v.atrasados,
        })),
      validacoes: validacoesRecentes({
        veiculo: event.id_veiculo ?? undefined,
        ponto: event.stop_id ?? undefined,
      }),
      pontos_permitidos: allowed,
      limites:
        "Ausência de passagem não prova ausência de atendimento. Confiança da regra é heurística, não probabilidade calibrada. Toda publicação depende do operador.",
    };
  }
  return {
    resumirEvento,
    validacoesRecentes,
    pontosPermitidos: allowed,
    tools: {
      resumir_evento: tool({
        description:
          "Consolida evidência, passagens, previsão, qualidade e ressalvas do evento em uma chamada.",
        inputSchema: z.object({}),
        execute: async () => resumirEvento(),
      }),
      validacoes_recentes: tool({
        description:
          "Consulta embarques SINTÉTICOS dos últimos 15 minutos, sem códigos de cartão.",
        inputSchema: z.object({
          veiculo: z.string().max(40).optional(),
          ponto: z.string().max(60).optional(),
        }),
        execute: async (args) => validacoesRecentes(args),
      }),
    },
  };
}
