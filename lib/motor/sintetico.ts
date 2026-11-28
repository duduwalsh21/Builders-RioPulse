import type { Fault, Gps, Passage, Validation } from "./types";

export const SEMENTE = "rio-pulse-embarques-v1";
export const CARTAO_EDUARDO = "DEMO-EDUARDO-483";
// Hipóteses demonstrativas: intensidade por ponto e horário, sem calibração em bilhetagem real.
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++)
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function gerarValidacoes(passagens: Passage[]): Validation[] {
  const result: Validation[] = [];
  let eduardo = false;
  for (const p of [...passagens].sort(
    (a, b) =>
      a.disponivel_em - b.disponivel_em || a.chave.localeCompare(b.chave),
  )) {
    const key = `${SEMENTE}|${p.id_veiculo}|${p.shape_id}|${p.volta}|${p.sequencia}|${p.instante}`;
    const hour = new Date(p.instante - 3 * 3600_000).getUTCHours();
    const peak = (hour >= 6 && hour < 9) || (hour >= 16 && hour < 20) ? 1.6 : 1;
    const stopWeight = 1 + (hash(p.stop_id) % 3) * 0.5;
    const targetEduardo =
      !eduardo &&
      p.servico === "483" &&
      p.stop_id === "2020O00082C0" &&
      p.instante >= Date.parse("2026-11-21T13:15:00Z");
    const n = Math.max(
      targetEduardo ? 1 : 0,
      Math.round((hash(key) % 5) * peak * stopWeight),
    );
    for (let i = 0; i < n; i++) {
      const isEduardo =
        !eduardo &&
        p.servico === "483" &&
        p.stop_id === "2020O00082C0" &&
        p.instante >= Date.parse("2026-11-21T13:15:00Z");
      if (isEduardo) eduardo = true;
      result.push({
        id: `${key}|${i}`,
        id_veiculo: p.id_veiculo,
        servico: p.servico,
        stop_id: p.stop_id,
        cartao: isEduardo
          ? CARTAO_EDUARDO
          : `DEMO-${String(hash(`${key}|${i}`) % 2000).padStart(4, "0")}`,
        ocorrido_em: p.instante,
        disponivel_em: Math.max(p.disponivel_em, p.instante + 1),
        origem: "sintetica",
        semente: SEMENTE,
      });
    }
  }
  return result;
}

/** Escolha baseada só nos veículos já conhecidos antes do início da demo. */
export function gerarFalhas(gps: Gps[], inicioDemo: number): Fault[] {
  const known = [
    ...new Set(
      gps
        .filter(
          (g) =>
            g.shape_id &&
            g.datetime < inicioDemo &&
            g.minuto_utc < inicioDemo - 60_000,
        )
        .map((g) => g.id_veiculo),
    ),
  ].sort((a, b) => hash(`${SEMENTE}|${a}`) - hash(`${SEMENTE}|${b}`));
  return known.slice(0, 2).map((id_veiculo, i) => ({
    id: `falha-demo-${i}`,
    id_veiculo,
    tipo: i === 0 ? "sem_gps" : "sem_tracado",
    inicio: inicioDemo + 15 * 60_000,
    fim: inicioDemo + 35 * 60_000,
  }));
}

export function aplicarFalha(
  g: Gps,
  faults: Fault[],
  enabled: boolean,
): Gps | null {
  if (!enabled) return g;
  const fault = faults.find(
    (f) =>
      f.id_veiculo === g.id_veiculo &&
      g.datetime >= f.inicio &&
      g.datetime < f.fim,
  );
  return fault?.tipo === "sem_gps"
    ? null
    : fault
      ? { ...g, shape_id: null }
      : g;
}
