import { randomUUID } from "node:crypto";
import { and, eq, gt, lte, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { criarContexto } from "./contexto";
import { avancar, novoEstado, FIM_REPLAY, PASSO_MS } from "./engine";
import { INICIO_REPLAY } from "./tempo";
import { preverChegadas } from "./previsao";
import { resumoDashboard } from "./dashboard";
import {
  aplicarImpactos,
  impactosAtivos,
  REGRA_CENARIO,
} from "@/lib/demo/cenarios";
import { expirarCenarios } from "@/lib/demo/expirar";
import type {
  Cenario,
  Context,
  EngineState,
  Fault,
  Gps,
  Validation,
} from "./types";

let cache: { value: Context; expires: number } | undefined;
export async function contextoDb(): Promise<Context> {
  if (cache && cache.expires > Date.now()) return cache.value;
  const [trajetos, pontos, pontosTrajeto, tempos, intervalos] =
    await Promise.all([
      db.select().from(s.trajeto),
      db.select().from(s.ponto),
      db.select().from(s.pontoTrajeto),
      db.select().from(s.tempoTrecho),
      db.select().from(s.intervaloTipico),
    ]);
  if (!trajetos.length) throw new Error("BASE_VAZIA");
  const value = criarContexto({
    trajetos,
    pontos,
    pontosTrajeto,
    tempos,
    intervalos,
  });
  cache = { value, expires: Date.now() + 60_000 };
  return value;
}
export function horaSimulada(
  r: {
    pausado: boolean;
    inicio_simulado: Date;
    inicio_real: Date;
    velocidade: number;
  },
  now = Date.now(),
) {
  return Math.min(
    FIM_REPLAY,
    r.inicio_simulado.getTime() +
      (r.pausado
        ? 0
        : Math.max(0, now - r.inicio_real.getTime()) * r.velocidade),
  );
}
const threshold = () =>
  Math.max(0, Math.min(1, Number(process.env.DETECTOR_CONFIANCA_MIN) || 0.65));

export async function tick() {
  const context = await contextoDb();
  return db.transaction(async (tx) => {
    await tx.execute(sql`set local lock_timeout = '3s'`);
    const [clock] = await tx
      .select()
      .from(s.relogio)
      .where(eq(s.relogio.id, 1))
      .for("update");
    if (!clock) throw new Error("RELOGIO_AUSENTE");
    const state = clock.estado ?? novoEstado(clock.rodada_id, clock.cenario);
    const until = Math.floor(horaSimulada(clock) / PASSO_MS) * PASSO_MS;
    await expirarCenarios(tx, clock.rodada_id, until);
    if (until <= state.processado) return { clock, state, context };
    const available = sql`greatest(${s.registroGps.datetime} + interval '0.001 second', ${s.registroGps.minuto_utc} + interval '1 minute')`;
    const [records, validations, faults] = await Promise.all([
      tx
        .select()
        .from(s.registroGps)
        .where(
          sql`${available} > ${new Date(state.processado).toISOString()}::timestamptz AND ${available} <= ${new Date(until).toISOString()}::timestamptz`,
        ),
      tx
        .select()
        .from(s.validacaoSintetica)
        .where(
          and(
            gt(s.validacaoSintetica.disponivel_em, new Date(state.processado)),
            lte(s.validacaoSintetica.disponivel_em, new Date(until)),
          ),
        ),
      tx.select().from(s.falhaSintetica),
    ]);
    const gps: Gps[] = records.map((g) => ({
      ...g,
      datetime: g.datetime.getTime(),
      minuto_utc: g.minuto_utc.getTime(),
    }));
    const vals: Validation[] = validations.map((v) => ({
      ...v,
      origem: "sintetica",
      ocorrido_em: v.ocorrido_em.getTime(),
      disponivel_em: v.disponivel_em.getTime(),
    }));
    const masks: Fault[] = faults.map((f) => ({
      ...f,
      tipo: f.tipo as Fault["tipo"],
      inicio: f.inicio.getTime(),
      fim: f.fim.getTime(),
    }));
    const previousPassages = state.passagens.length;
    avancar(state, gps, vals, masks, until, context, threshold());
    const passages = state.passagens.slice(previousPassages).map((p) => ({
      id_veiculo: p.id_veiculo,
      stop_id: p.stop_id,
      shape_id: p.shape_id,
      volta: p.volta,
      sequencia: p.sequencia,
      rodada_id: state.rodada,
      instante: new Date(p.instante),
      disponivel_em: new Date(p.disponivel_em),
    }));
    for (let i = 0; i < passages.length; i += 500)
      await tx
        .insert(s.passagem)
        .values(passages.slice(i, i + 500))
        .onConflictDoNothing();
    const events = Object.values(state.eventos).map((e) => ({
      chave: `${state.rodada}|${e.chave}`,
      rodada_id: state.rodada,
      tipo: e.tipo,
      servico: e.servico,
      shape_id: e.shape_id,
      stop_id: e.stop_id,
      id_veiculo: e.id_veiculo,
      detectado_em: new Date(e.detectado_em),
      resolvido_em: e.resolvido_em === null ? null : new Date(e.resolvido_em),
      evidencia: e.evidencia,
      confianca_regra: e.confianca,
      regra: e.regra,
      elegivel_ia: e.elegivel_ia,
      origem: e.origem,
      status:
        e.resolvido_em === null ? ("novo" as const) : ("expirado" as const),
    }));
    for (let i = 0; i < events.length; i += 300)
      await tx
        .insert(s.evento)
        .values(events.slice(i, i + 300))
        .onConflictDoUpdate({
          target: s.evento.chave,
          set: {
            evidencia: sql`excluded.evidencia`,
            confianca_regra: sql`excluded.confianca_regra`,
            elegivel_ia: sql`excluded.elegivel_ia`,
            resolvido_em: sql`excluded.resolvido_em`,
            status: sql`case when evento.status in ('publicado','rejeitado','encerrado_sem_aviso') then evento.status when excluded.resolvido_em is not null then 'expirado'::evento_status else evento.status end`,
          },
        });
    await tx
      .update(s.aviso)
      .set({ status: "expirado" })
      .where(
        and(
          eq(s.aviso.status, "ativo"),
          lte(s.aviso.valido_ate, new Date(state.processado)),
        ),
      );
    const update = {
      estado: state,
      processado_ate: new Date(state.processado),
      ...(until >= FIM_REPLAY
        ? {
            pausado: true,
            inicio_simulado: new Date(FIM_REPLAY),
            inicio_real: new Date(),
          }
        : {}),
    };
    await tx.update(s.relogio).set(update).where(eq(s.relogio.id, 1));
    return { clock: { ...clock, ...update }, state, context };
  });
}

export async function controlarRelogio(
  action: "iniciar" | "pausar" | "velocidade" | "reiniciar",
  speed?: number,
  scenario?: Cenario,
) {
  return db.transaction(async (tx) => {
    const [clock] = await tx
      .select()
      .from(s.relogio)
      .where(eq(s.relogio.id, 1))
      .for("update");
    if (!clock) throw new Error("RELOGIO_AUSENTE");
    const now = new Date(),
      current = horaSimulada(clock, now.getTime());
    if (action === "reiniciar") {
      await tx
        .delete(s.propostaLembrete)
        .where(eq(s.propostaLembrete.rodada_id, clock.rodada_id));
      await tx
        .delete(s.lembrete)
        .where(eq(s.lembrete.rodada_id, clock.rodada_id));
      await tx
        .delete(s.mensagem)
        .where(eq(s.mensagem.rodada_id, clock.rodada_id));
      await tx.delete(s.evento).where(eq(s.evento.rodada_id, clock.rodada_id));
      await tx
        .delete(s.passagem)
        .where(eq(s.passagem.rodada_id, clock.rodada_id));
      const rodada = randomUUID();
      const [updated] = await tx
        .update(s.relogio)
        .set({
          rodada_id: rodada,
          cenario: scenario ?? clock.cenario,
          inicio_real: now,
          inicio_simulado: INICIO_REPLAY,
          pausado: true,
          velocidade: 1,
          processado_ate: new Date(novoEstado(rodada).processado),
          estado: null,
        })
        .where(eq(s.relogio.id, 1))
        .returning();
      return updated;
    }
    const [updated] = await tx
      .update(s.relogio)
      .set({
        inicio_real: now,
        inicio_simulado: new Date(current),
        pausado:
          action === "iniciar"
            ? false
            : action === "pausar"
              ? true
              : clock.pausado,
        velocidade:
          action === "velocidade" ||
          (action === "iniciar" && speed !== undefined)
            ? speed!
            : clock.velocidade,
      })
      .where(eq(s.relogio.id, 1))
      .returning();
    return updated;
  });
}

export async function estadoPublico(stopId?: string) {
  const { context } = await tick();
  return db.transaction(async (tx) => {
    const [clock] = await tx
      .select()
      .from(s.relogio)
      .where(eq(s.relogio.id, 1))
      .for("share");
    if (!clock) throw new Error("RELOGIO_AUSENTE");
    const state = clock.estado ?? novoEstado(clock.rodada_id, clock.cenario);
    const events = await tx
      .select()
      .from(s.evento)
      .where(eq(s.evento.rodada_id, state.rodada))
      .orderBy(s.evento.detectado_em);
    const impactos = impactosAtivos(events, state.processado, state.rodada);
    const arrivals = aplicarImpactos(
      stopId ? preverChegadas(state, stopId, context, undefined, Infinity) : [],
      impactos,
    );
    const notices = stopId
      ? await tx
          .select({
            id: s.aviso.id,
            evento_id: s.aviso.evento_id,
            texto: s.aviso.texto,
            servico: s.aviso.servico,
            valido_ate: s.aviso.valido_ate,
            origem: s.evento.origem,
          })
          .from(s.aviso)
          .innerJoin(s.avisoPonto, eq(s.aviso.id, s.avisoPonto.aviso_id))
          .innerJoin(s.evento, eq(s.aviso.evento_id, s.evento.id))
          .where(
            and(
              eq(s.evento.rodada_id, state.rodada),
              eq(s.avisoPonto.stop_id, stopId),
              eq(s.aviso.status, "ativo"),
              lte(s.aviso.valido_de, new Date(state.processado)),
              gt(s.aviso.valido_ate, new Date(state.processado)),
            ),
          )
      : [];
    const demand: Record<string, number> = {};
    for (const v of state.validacoes)
      demand[v.id_veiculo] = (demand[v.id_veiculo] ?? 0) + 1;
    const pontoConsultado = stopId
      ? (context.stops[stopId] ??
        (
          await tx
            .select()
            .from(s.gtfsPonto)
            .where(eq(s.gtfsPonto.stop_id, stopId))
        )[0] ??
        null)
      : null;
    return {
      ...resumoDashboard(state, context, events),
      relogio: {
        rodada: clock.rodada_id,
        agora: horaSimulada(clock),
        processado_ate: state.processado,
        pausado: clock.pausado,
        velocidade: clock.velocidade,
        cenario: clock.cenario,
        inicio: INICIO_REPLAY.getTime(),
        fim: FIM_REPLAY,
      },
      indicadores: {
        veiculos: Object.keys(state.veiculos).length,
        passagens: state.passagens.length,
        eventos: events.length,
        aguardando: events.filter((e) => e.status === "aguardando_operador")
          .length,
        validacoes_sinteticas_15min: state.validacoes.length,
      },
      eventos: events
        .filter((e) => !stopId || e.stop_id === stopId)
        .reverse()
        .slice(0, 300),
      cenarios_demo: events.filter((e) => e.regra === REGRA_CENARIO),
      impactos_demo: impactos.filter((i) => !stopId || i.stop_id === stopId),
      pontos: Object.values(context.stops).sort((a, b) =>
        a.nome.localeCompare(b.nome),
      ),
      ponto: pontoConsultado,
      chegadas: arrivals.map((p) => ({
        ...p,
        embarques_simulados_15min: demand[p.id_veiculo] ?? 0,
      })),
      avisos: notices,
      sintetico: {
        origem: "sintetica",
        descricao:
          "Embarques simulados. Sem integração com o Jaé. Não representa lotação.",
      },
    };
  });
}

export async function snapshotEvento(id: number) {
  const { context } = await tick();
  // A evidência e o estado precisam pertencer ao mesmo corte, mesmo com outro tick concorrente.
  return db.transaction(async (tx) => {
    const [clock] = await tx
      .select()
      .from(s.relogio)
      .where(eq(s.relogio.id, 1))
      .for("share");
    if (!clock) throw new Error("RELOGIO_AUSENTE");
    const state = clock.estado ?? novoEstado(clock.rodada_id, clock.cenario);
    const [event] = await tx
      .select()
      .from(s.evento)
      .where(and(eq(s.evento.id, id), eq(s.evento.rodada_id, clock.rodada_id)));
    if (!event) throw new Error("EVENTO_AUSENTE");
    const [investigation] = await tx
      .select()
      .from(s.investigacao)
      .where(eq(s.investigacao.evento_id, id));
    const mocks = await tx
      .select()
      .from(s.evento)
      .where(
        and(
          eq(s.evento.rodada_id, clock.rodada_id),
          eq(s.evento.regra, REGRA_CENARIO),
        ),
      );
    return {
      event,
      investigation,
      state: structuredClone(state) as EngineState,
      context,
      impactos: impactosAtivos(mocks, state.processado, state.rodada),
    };
  });
}
