import type { ImpactoDemo } from "@/lib/demo/cenarios";
import type { Prediction } from "@/lib/motor/types";
import { calendarioAtivo, normalizar } from "./rotas";
import type { Rede } from "./types";

export const JANELA_PONTO_MIN = 20;
const MINUTO = 60_000;
const DIA = 86_400_000;
const UTC_RIO = 3 * 3_600_000;

type Previsao = Prediction & {
  atraso_simulado_min?: number;
  cenarios_demo?: { id: string; titulo: string }[];
};
export type ChegadaPainel = {
  id: string;
  servico: string;
  destino: string;
  chegada_prevista: number;
  fonte: "gps" | "frequencia_gtfs";
  id_veiculo: string | null;
  intervalo_min?: number;
  atraso_simulado_min: number;
};

/** O GTFS usa frequências sem horários exatos. Os slots abaixo são aproximações
 * ancoradas no início de cada faixa + offset do ponto, sempre identificadas sem GPS.
 * Previsões GPS substituem essas aproximações para a mesma linha e destino. */
export function montarPainelPonto({
  stopId,
  agora,
  previsoes,
  rede,
  impactos = [],
  eventosPublicados = [],
  janelaMin = JANELA_PONTO_MIN,
  observadoEm = agora,
}: {
  stopId: string;
  agora: number;
  previsoes: Previsao[];
  rede: Rede | null;
  impactos?: ImpactoDemo[];
  eventosPublicados?: number[];
  janelaMin?: number;
  observadoEm?: number;
}) {
  const ate = agora + janelaMin * MINUTO;
  const ativos = impactos.filter(
    (i) =>
      i.stop_id === stopId &&
      i.disponivel_em <= observadoEm &&
      i.ocorrido_em <= observadoEm &&
      i.fim_em > observadoEm,
  );
  const gps = previsoes.filter((p) => p.stop_id === stopId);
  const comGps = new Set(
    gps.map((p) => `${p.servico}|${normalizar(p.destino)}`),
  );
  const chegadas = new Map<string, ChegadaPainel>();
  const adicionar = (p: ChegadaPainel) => {
    if (p.chegada_prevista >= agora && p.chegada_prevista <= ate)
      chegadas.set(p.id, p);
  };
  for (const p of gps) {
    adicionar({
      id: `gps:${p.id_veiculo}:${p.shape_id}`,
      servico: p.servico,
      destino: p.destino,
      chegada_prevista: p.chegada_prevista,
      fonte: "gps",
      id_veiculo: p.id_veiculo,
      atraso_simulado_min: p.atraso_simulado_min ?? 0,
    });
  }

  const rio = new Date(agora - UTC_RIO);
  const diaRio = Date.UTC(
    rio.getUTCFullYear(),
    rio.getUTCMonth(),
    rio.getUTCDate(),
  );
  for (const p of rede?.padroes ?? []) {
    if (comGps.has(`${p.linha}|${normalizar(p.destino)}`)) continue;
    const impactosLinha = ativos.filter(
      (i) => i.servico === p.linha && !i.veiculo_alvo,
    );
    const atraso = Math.max(0, ...impactosLinha.map((i) => i.atraso_min));
    for (const [indice, ponto] of p.pontos.entries()) {
      if (ponto.id !== stopId || !Number.isFinite(ponto.offset)) continue;
      for (const f of p.frequencias) {
        if (
          ![f.inicio, f.fim, f.intervalo].every(Number.isFinite) ||
          !Number.isInteger(f.intervalo) ||
          f.intervalo <= 0 ||
          f.fim <= f.inicio
        )
          continue;
        // Serviços podem passar da meia-noite; a janela também pode virar o dia.
        const diasAnteriores = Math.ceil((f.fim + ponto.offset) / 86_400);
        for (let dia = -diasAnteriores; dia <= 1; dia++) {
          const dataServico = new Date(diaRio + dia * DIA);
          if (
            !calendarioAtivo(
              rede!.calendarios.find((c) => c.id === f.servico),
              dataServico,
            )
          )
            continue;
          const inicio =
            dataServico.getTime() + UTC_RIO + (f.inicio + ponto.offset) * 1000;
          const fim =
            dataServico.getTime() + UTC_RIO + (f.fim + ponto.offset) * 1000;
          const passo = f.intervalo * 1000;
          const primeiro = Math.max(
            0,
            Math.ceil((agora - atraso * MINUTO - inicio) / passo),
          );
          for (
            let t = inicio + primeiro * passo;
            t < fim && t + atraso * MINUTO <= ate;
            t += passo
          ) {
            adicionar({
              id: `gtfs:${p.id}:${indice}:${t}`,
              servico: p.linha,
              destino: p.destino,
              chegada_prevista: t + atraso * MINUTO,
              fonte: "frequencia_gtfs",
              id_veiculo: null,
              intervalo_min: f.intervalo / 60,
              atraso_simulado_min: atraso,
            });
          }
        }
      }
    }
  }
  const ordenadas = [...chegadas.values()].sort(
    (a, b) =>
      a.chegada_prevista - b.chegada_prevista ||
      a.servico.localeCompare(b.servico, "pt-BR", { numeric: true }) ||
      a.id.localeCompare(b.id),
  );
  return {
    de: agora,
    ate,
    janela_min: janelaMin,
    cadastro_disponivel: rede !== null,
    chegadas: ordenadas,
    linhas: [...new Set(ordenadas.map((p) => p.servico))],
    alertas_simulados: ativos
      .filter((i) => !eventosPublicados.includes(i.evento_id))
      .map((i) => ({
        id: i.evento_id,
        codigo: i.codigo,
        titulo: i.titulo,
        servico: i.servico,
        atraso_min: i.atraso_min,
        valido_ate: i.fim_em,
        veiculo_alvo: i.veiculo_alvo,
        proxima_chegada:
          gps
            .filter(
              (p) =>
                p.servico === i.servico &&
                p.shape_id === i.shape_id &&
                (!i.veiculo_alvo || p.id_veiculo === i.veiculo_alvo) &&
                p.chegada_prevista >= agora,
            )
            .sort((a, b) => a.chegada_prevista - b.chegada_prevista)[0]
            ?.chegada_prevista ?? null,
      })),
  };
}
export type PainelPonto = ReturnType<typeof montarPainelPonto>;
