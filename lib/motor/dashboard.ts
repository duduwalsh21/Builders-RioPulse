import type { Context, EngineState } from "./types";

type Event = {
  id: number;
  servico: string | null;
  id_veiculo: string | null;
  stop_id: string | null;
  tipo: string;
  status: string;
  resolvido_em: Date | null;
};

export function resumoDashboard(
  state: EngineState,
  context: Context,
  events: Event[],
) {
  const active = events.filter(
    (e) =>
      !e.resolvido_em &&
      !["rejeitado", "encerrado_sem_aviso"].includes(e.status),
  );
  const lines = [
    ...new Set(Object.values(context.shapes).map((s) => s.servico)),
  ].sort();
  const vehicles = Object.values(state.veiculos).filter(
    (v) => state.processado - v.instante <= 300_000,
  );
  return {
    mapa: vehicles.map((v) => {
      const event = active.find((e) => e.id_veiculo === v.id);
      return {
        id: v.id,
        servico: v.servico,
        lat: v.lat,
        lon: v.lon,
        instante: v.instante,
        destino: v.shape
          ? (context.shapes[v.shape]?.destino ?? "")
          : "Trajeto indisponível",
        atencao: !!event,
        evento_id: event?.id ?? null,
      };
    }),
    linhas: lines.map((servico) => ({
      servico,
      veiculos: vehicles.filter((v) => v.servico === servico).length,
      ocorrencias: active.filter((e) => e.servico === servico).length,
    })),
    resumo: {
      veiculos_recentes: vehicles.length,
      ocorrencias_ativas: active.length,
      linhas: lines.length,
      linhas_sem_ocorrencias: lines.filter(
        (line) => !active.some((e) => e.servico === line),
      ).length,
    },
    movimentacoes: state.validacoes
      .slice(-12)
      .reverse()
      .map((v) => ({
        id: v.id,
        veiculo: v.id_veiculo,
        linha: v.servico,
        ponto: context.stops[v.stop_id]?.nome ?? v.stop_id,
        instante: v.ocorrido_em,
      })),
  };
}
