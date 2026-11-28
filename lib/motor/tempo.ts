// Horário do Rio e faixas de 15 minutos. O Rio é UTC-3 fixo (sem horário de verão).

export const OFFSET_RIO_MIN = -180;

/** Início padrão do replay: sábado 21/11/2026, 10h15 do Rio. Usado pelo seed e pelo Reiniciar demo. */
export const INICIO_REPLAY = new Date("2026-11-21T13:15:00Z");

/** Minuto do dia no horário do Rio (0 a 1439). */
export function minutoDoDiaRio(instante: Date): number {
  const m =
    instante.getUTCHours() * 60 + instante.getUTCMinutes() + OFFSET_RIO_MIN;
  return ((m % 1440) + 1440) % 1440;
}

/** Faixa de 15 minutos: minuto do dia no Rio no início da faixa (600 = 10h00, 615 = 10h15). */
export function faixa15(instante: Date): number {
  return Math.floor(minutoDoDiaRio(instante) / 15) * 15;
}

/** 615 -> "10h15" */
export function formataMinutoDoDia(minuto: number): string {
  const h = Math.floor(minuto / 60);
  const m = minuto % 60;
  return `${String(h).padStart(2, "0")}h${String(m).padStart(2, "0")}`;
}

/** 615 -> "10h15–10h30" */
export function formataFaixa(faixa: number): string {
  return `${formataMinutoDoDia(faixa)}–${formataMinutoDoDia(faixa + 15)}`;
}

/** Início do minuto (UTC) que contém o instante. */
export function inicioDoMinuto(instante: Date): Date {
  return new Date(Math.floor(instante.getTime() / 60_000) * 60_000);
}
