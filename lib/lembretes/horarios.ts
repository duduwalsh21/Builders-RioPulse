import type { ImpactoDemo } from "@/lib/demo/cenarios";
import {
  montarPainelPonto,
  type ChegadaPainel,
} from "@/lib/transporte/painel-ponto";
import type { Rede } from "@/lib/transporte/types";
import { normalizar } from "@/lib/transporte/rotas";

const MINUTO = 60_000,
  DIA = 86_400_000;
export const diaNoRio = (t: number) =>
  new Date(t - 3 * 3_600_000).toISOString().slice(0, 10);
export const horarioNoRio = (dia: string, horario: string) =>
  Date.parse(`${dia}T${horario}:00-03:00`);
export type Agenda = {
  id: number;
  stop_id: string;
  linhas: string[];
  horario: string;
  ativo: boolean;
};
export type EtapaEnviada = {
  agenda_id: number;
  dia_servico: string;
  servico: string;
  antecedencia_min: number;
  referencia_id: string;
};

/** Cada linha acompanha a primeira chegada estimada a partir do horário escolhido.
 * Uma etapa enviada fixa a chegada acompanhada: o aviso de 15 não passa para outro
 * ônibus se aquele veículo perde GPS ou já passou. Frequência continua aproximada. */
export function avaliarAgendas({
  agendas,
  enviadas,
  agora,
  rede,
  gps,
  impactos = [],
}: {
  agendas: Agenda[];
  enviadas: EtapaEnviada[];
  agora: number;
  rede: Rede;
  gps: Map<string, ChegadaPainel[]>;
  impactos?: ImpactoDemo[];
}) {
  const avisos: (EtapaEnviada & {
    chegada_prevista: Date;
    fonte: "gps" | "frequencia_gtfs";
    disparado_em: Date;
  })[] = [];
  for (const agenda of agendas.filter((a) => a.ativo)) {
    // Também atende viagens de madrugada cujo aviso de 30 min cai no dia anterior.
    for (const offset of [-1, 0, 1]) {
      const dia = diaNoRio(agora + offset * DIA);
      const alvo = horarioNoRio(dia, agenda.horario);
      if (
        !Number.isFinite(alvo) ||
        agora < alvo - 30 * MINUTO ||
        agora >= alvo + DIA
      )
        continue;
      const programadas = montarPainelPonto({
        stopId: agenda.stop_id,
        agora: alvo,
        observadoEm: agora,
        previsoes: [],
        rede,
        impactos,
        janelaMin: 24 * 60,
      }).chegadas.filter((p) => p.chegada_prevista < alvo + DIA);
      const observadas = gps.get(agenda.stop_id) ?? [];
      for (const linha of agenda.linhas) {
        const anteriores = enviadas.filter(
          (e) =>
            e.agenda_id === agenda.id &&
            e.dia_servico === dia &&
            e.servico === linha,
        );
        if (anteriores.some((e) => e.antecedencia_min === 15)) continue;
        const referencia = anteriores[0]?.referencia_id;
        let chegada: ChegadaPainel | undefined;
        if (referencia) {
          chegada = [...observadas, ...programadas].find(
            (p) => p.id === referencia,
          );
        } else {
          const programada = programadas.find((p) => p.servico === linha);
          const margem =
            Math.max(5, Math.min(15, (programada?.intervalo_min ?? 20) / 2)) *
            MINUTO;
          chegada =
            observadas
              .filter(
                (p) =>
                  p.servico === linha &&
                  p.chegada_prevista >= alvo &&
                  p.chegada_prevista < alvo + DIA &&
                  (!programada ||
                    (normalizar(p.destino) === normalizar(programada.destino) &&
                      Math.abs(
                        p.chegada_prevista - programada.chegada_prevista,
                      ) <= margem)),
              )
              .sort((a, b) => a.chegada_prevista - b.chegada_prevista)[0] ??
            programada;
        }
        if (!chegada) continue;
        const falta = chegada.chegada_prevista - agora;
        if (falta <= 0 || falta > 30 * MINUTO) continue;
        // Ao criar ou reabrir tarde, enviar somente a etapa útil; nunca dois
        // avisos simultâneos dizendo que faltam 30 e 15 min para o mesmo ônibus.
        const etapa = falta <= 15 * MINUTO ? 15 : 30;
        if (anteriores.some((e) => e.antecedencia_min === etapa)) continue;
        avisos.push({
          agenda_id: agenda.id,
          dia_servico: dia,
          servico: linha,
          antecedencia_min: etapa,
          referencia_id: chegada.id,
          chegada_prevista: new Date(chegada.chegada_prevista),
          fonte: chegada.fonte,
          disparado_em: new Date(agora),
        });
      }
    }
  }
  return avisos;
}
