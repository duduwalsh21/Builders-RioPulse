import { faixa15 } from "./tempo";
import { tipico } from "./contexto";
import type { Candidate, Context, EngineState, Passage } from "./types";

export const REGRAS = {
  versao: "regras-v1",
  multiplicadorBuraco: 2,
  minimoBuracoS: 600,
  comboioS: 120,
  desvioM: 300,
  desvioS: 240,
  gpsAntigoS: 180,
  confiancaMin: 0.65,
};

export function detectar(
  state: EngineState,
  c: Context,
  T: number,
  threshold = REGRAS.confiancaMin,
) {
  const active = new Set<string>();
  function candidate(
    input: Omit<Candidate, "resolvido_em" | "elegivel_ia" | "regra">,
  ) {
    active.add(input.chave);
    const previous = state.eventos[input.chave];
    state.eventos[input.chave] = {
      ...input,
      detectado_em: previous?.detectado_em ?? input.detectado_em,
      resolvido_em: null,
      elegivel_ia: input.confianca >= threshold,
      regra: REGRAS.versao,
    };
  }
  const byStop: Record<string, Passage[]> = {};
  for (const p of state.passagens)
    (byStop[`${p.shape_id}|${p.stop_id}`] ??= []).push(p);
  for (const [key, all] of Object.entries(byStop)) {
    const sorted = all.toSorted((a, b) => a.instante - b.instante);
    const latestByVehicle = new Map<string, number>();
    const passes = sorted.filter((p) => {
      const previous = latestByVehicle.get(p.id_veiculo);
      if (previous !== undefined && p.instante - previous < 300_000)
        return false;
      latestByVehicle.set(p.id_veiculo, p.instante);
      return true;
    });
    const last = passes.at(-1);
    if (!last) continue;
    const typical = tipico(c.intervalos[key], faixa15(new Date(T)));
    if (typical && typical.amostras >= 3) {
      const elapsed = (T - last.instante) / 1000;
      const limit = Math.max(
        REGRAS.minimoBuracoS,
        typical.mediana_s * REGRAS.multiplicadorBuraco,
      );
      if (elapsed >= limit) {
        const vehicles = Object.values(state.veiculos).filter(
          (v) => v.shape === last.shape_id,
        );
        const fresh = vehicles.filter(
          (v) => T - v.instante <= 300_000 && v.off <= 60,
        ).length;
        const quality = vehicles.length ? fresh / vehicles.length : 0;
        const confidence = Math.min(
          0.9,
          0.45 + 0.3 * quality + 0.1 * Math.min(typical.amostras / 10, 1),
        );
        candidate({
          chave: `buraco|${last.chave}`,
          tipo: "buraco",
          servico: last.servico,
          shape_id: last.shape_id,
          stop_id: last.stop_id,
          id_veiculo: null,
          detectado_em: T,
          confianca: confidence,
          origem: state.cenario === "real" ? "real" : "mista",
          evidencia: {
            resumo: `Sem passagem observada há ${(elapsed / 60).toFixed(1)} min; referência histórica ${(typical.mediana_s / 60).toFixed(1)} min.`,
            observado_ate: T,
            origem: state.cenario === "real" ? "real" : "mista",
            ultima_passagem: last.instante,
            intervalo_s: elapsed,
            limiar_s: limit,
            mediana_s: typical.mediana_s,
            amostras: typical.amostras,
            fallback: typical.fallback,
            veiculos_recentes: fresh,
            veiculos_conhecidos: vehicles.length,
            ressalva:
              "Ausência de passagem observada não comprova ausência de atendimento.",
          },
        });
      }
    }
    const previous = passes.at(-2);
    if (
      previous &&
      last.id_veiculo !== previous.id_veiculo &&
      last.instante - previous.instante < REGRAS.comboioS * 1000 &&
      T - last.disponivel_em < 180_000
    ) {
      let start = passes.length - 2;
      while (
        start > 0 &&
        passes[start].instante - passes[start - 1].instante <
          REGRAS.comboioS * 1000
      )
        start--;
      const cluster = passes.slice(start);
      candidate({
        chave: `comboio|${cluster[0].chave}`,
        tipo: "comboio",
        servico: last.servico,
        shape_id: last.shape_id,
        stop_id: last.stop_id,
        id_veiculo: last.id_veiculo,
        detectado_em: T,
        confianca: 0.82,
        origem: state.cenario === "real" ? "real" : "mista",
        evidencia: {
          resumo: `${cluster.length} passagens próximas; último intervalo de ${Math.round((last.instante - previous.instante) / 1000)} s.`,
          observado_ate: T,
          origem: state.cenario === "real" ? "real" : "mista",
          veiculos: cluster.map((p) => p.id_veiculo),
          instantes: cluster.map((p) => p.instante),
          limiar_s: REGRAS.comboioS,
        },
      });
    }
  }
  for (const v of Object.values(state.veiculos)) {
    if (
      v.foraDesde !== null &&
      v.off > REGRAS.desvioM &&
      T - v.foraDesde >= REGRAS.desvioS * 1000 &&
      T - v.instante <= 180_000 &&
      v.foraRegistros >= 4
    ) {
      candidate({
        chave: `desvio|${v.id}|${v.foraDesde}`,
        tipo: "desvio",
        servico: v.servico,
        shape_id: v.shape,
        stop_id: null,
        id_veiculo: v.id,
        detectado_em: T,
        confianca: 0.62,
        origem: "real",
        evidencia: {
          resumo: `Posições persistentes a ${Math.round(v.off)} m do traçado; requer verificação de qualidade.`,
          observado_ate: T,
          origem: "real",
          afastamento_m: v.off,
          desde: v.foraDesde,
          registros: v.foraRegistros,
        },
      });
    }
  }
  const byVehicle: Record<string, typeof state.validacoes> = {};
  for (const v of state.validacoes)
    if (T - v.disponivel_em <= 180_000)
      (byVehicle[v.id_veiculo] ??= []).push(v);
  for (const [id, validations] of Object.entries(byVehicle)) {
    const v = state.veiculos[id],
      last = validations.at(-1)!;
    const missing = !v || T - v.recebido > REGRAS.gpsAntigoS * 1000;
    // Um shape vazio isolado é comum no GPS. Exigir persistência evita falsos incidentes.
    const noShape =
      v &&
      !v.shape &&
      !missing &&
      v.semShapeDesde !== null &&
      T - v.semShapeDesde >= 180_000;
    if (!missing && !noShape) continue;
    const type = missing ? "sem_gps_validacoes" : "sem_tracado_validacoes";
    const since = missing
      ? (v?.recebido ?? state.processado)
      : (v.semShapeDesde ?? T);
    candidate({
      chave: `${type}|${id}|${since}`,
      tipo: type,
      servico: last.servico,
      shape_id: null,
      stop_id: last.stop_id,
      id_veiculo: id,
      detectado_em: T,
      confianca: 0.7,
      origem: "mista",
      evidencia: {
        resumo: `${validations.length} validações sintéticas recentes com ${missing ? "GPS ausente/desatualizado" : "GPS sem traçado válido"}.`,
        observado_ate: T,
        origem: "mista",
        validacoes_sinteticas: validations.length,
        ultimo_gps: v?.recebido ?? null,
        ressalva:
          "Cenário demonstrativo. As validações são derivadas do GPS de referência, sem integração com o Jaé.",
      },
    });
  }
  for (const event of Object.values(state.eventos))
    if (!active.has(event.chave) && event.resolvido_em === null)
      event.resolvido_em = T;
}
