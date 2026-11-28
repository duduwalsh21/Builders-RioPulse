import { z } from "zod";
import type { Prediction } from "@/lib/motor/types";
import { PONTO_DEMO } from "./perfis";
export const CENARIOS_DEMO = [
  {
    id: "acidente",
    tipo: "acidente_simulado",
    titulo: "Acidente no entorno",
    descricao:
      "Colisão fictícia perto do ponto, com uma faixa temporariamente bloqueada.",
    atraso_min: 12,
    duracao_min: 20,
    texto_aviso:
      "Simulação: acidente no entorno de Botafogo. A linha 483 pode demorar cerca de 12 min a mais. Consulte as chegadas.",
  },
  {
    id: "transito",
    tipo: "lentidao_simulada",
    titulo: "Trânsito lento",
    descricao:
      "Retenção fictícia no acesso a Botafogo, aumentando o tempo de aproximação.",
    atraso_min: 7,
    duracao_min: 15,
    texto_aviso:
      "Simulação: trânsito lento em Botafogo. A linha 483 pode demorar cerca de 7 min a mais. Acompanhe a previsão.",
  },
  {
    id: "pane",
    tipo: "pane_simulada",
    titulo: "Ônibus com pane",
    descricao:
      "Pane fictícia no veículo que está mais próximo. Os outros ônibus mantêm suas estimativas.",
    atraso_min: 18,
    duracao_min: 25,
    texto_aviso:
      "Simulação: um ônibus da linha 483 está com pane. Esse veículo tem atraso estimado de 18 min; consulte os próximos.",
  },
] as const;
export type CodigoCenario = (typeof CENARIOS_DEMO)[number]["id"];
export const REGRA_CENARIO = "cenario_mock_v1";
export const evidenciaCenario = z.object({
  mock: z.literal(true),
  codigo: z.enum(["acidente", "transito", "pane"]),
  titulo: z.string(),
  resumo: z.string(),
  rodada: z.string(),
  origem: z.literal("sintetica"),
  ocorrido_em: z.number(),
  disponivel_em: z.number(),
  observado_ate: z.number(),
  fim_em: z.number(),
  atraso_min: z.number().min(0).max(30),
  stop_id: z.string(),
  servico: z.string(),
  shape_id: z.string(),
  veiculo_alvo: z.string().nullable(),
  texto_aviso: z.string().max(160),
  ressalva: z.string(),
});
export type EvidenciaCenario = z.infer<typeof evidenciaCenario>;
export type ImpactoDemo = EvidenciaCenario & { evento_id: number };
type Evento = {
  id: number;
  rodada_id: string;
  regra: string;
  evidencia: unknown;
  resolvido_em: Date | null;
};
export function impactosAtivos(
  eventos: Evento[],
  agora: number,
  rodada: string,
): ImpactoDemo[] {
  return eventos.flatMap((e) => {
    if (e.regra !== REGRA_CENARIO || e.rodada_id !== rodada || e.resolvido_em)
      return [];
    const parsed = evidenciaCenario.safeParse(e.evidencia);
    if (!parsed.success) return [];
    const v = parsed.data;
    return v.rodada === rodada &&
      v.ocorrido_em <= agora &&
      v.disponivel_em <= agora &&
      v.fim_em > agora
      ? [{ ...v, evento_id: e.id }]
      : [];
  });
}
export function aplicarImpactos<T extends Prediction>(
  previsoes: T[],
  impactos: ImpactoDemo[],
) {
  return previsoes
    .map((p) => {
      const relevant = impactos.filter(
        (i) =>
          i.stop_id === p.stop_id &&
          i.servico === p.servico &&
          i.shape_id === p.shape_id &&
          (!i.veiculo_alvo || i.veiculo_alvo === p.id_veiculo),
      );
      const atraso = relevant.length
        ? Math.max(...relevant.map((i) => i.atraso_min))
        : 0;
      return {
        ...p,
        chegada_prevista: p.chegada_prevista + atraso * 60000,
        chegada_sem_cenario: p.chegada_prevista,
        atraso_simulado_min: atraso,
        cenarios_demo: relevant.map((i) => ({
          id: i.codigo,
          titulo: i.titulo,
        })),
      };
    })
    .sort((a, b) => a.chegada_prevista - b.chegada_prevista);
}
export const PONTO_CENARIOS = PONTO_DEMO;
