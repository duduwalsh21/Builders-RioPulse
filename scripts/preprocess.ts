// Pré-processamento: carrega o GTFS e o GPS dos 5 exemplos e calcula os típicos do histórico.
// Carga destrutiva opcional: npm run preprocess -- --recriar. Prefira db:atualizar.
// Pode rodar de novo do zero: lê e calcula tudo antes e grava numa transação só (TRUNCATE + inserts).
import "./env";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import readline from "node:readline";
import zlib from "node:zlib";
import { parse } from "csv-parse";
import { and, eq, getTableName, gte, is, lt, sql } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import StreamZip from "node-stream-zip";
import * as s from "@/lib/db/schema";
import {
  dentroDoMunicipio,
  montaTracado,
  pontosNoTracado,
} from "@/lib/motor/geo";
import { faixa15, formataFaixa, INICIO_REPLAY } from "@/lib/motor/tempo";
import { INICIO_DADOS } from "@/lib/motor/engine";

const DATA = path.join(process.cwd(), "data");
const ARQ_GTFS = path.join(DATA, "referencias", "gtfs_schedule.zip");
const DIR_EXEMPLOS = path.join(DATA, "exemplos");
const DIR_HISTORICO = path.join(DATA, "historico");

// Regra do projeto: tempos e intervalos típicos vêm só de 07/11 e 14/11. O 21/11 é o dia da demo.
const DIAS_HISTORICO = ["2026-11-07", "2026-11-14"];
const DIA_DEMO = "2026-11-21";

const LOTE = 2000;

// Mesmo veículo no mesmo ponto em menos que isso conta como uma passagem só (terminal de circular).
const MESMA_PASSAGEM_S = 300;

// Conferência pedida ao final: Botafogo de Futebol e Regatas, linha 483 sentido Penha, 10h às 11h30.
const CONFERENCIA = {
  stop_id: "2020O00082C0",
  servico: "483",
  destino: "Penha",
  deFaixa: 600,
  ateFaixa: 690,
};

// Tabelas que o pré-processamento recria. usuario, mensagem e relogio ficam.
const TABELAS_RECRIADAS = [
  s.linha,
  s.trajeto,
  s.ponto,
  s.pontoTrajeto,
  s.veiculo,
  s.registroGps,
  s.passagem,
  s.tempoTrecho,
  s.intervaloTipico,
  s.evento,
  s.investigacao,
  s.decisao,
  s.aviso,
  s.avisoPonto,
  s.lembrete,
  s.validacaoSintetica,
  s.falhaSintetica,
];

// ---------------------------------------------------------------- utilidades

type RegistroBruto = {
  id_veiculo?: unknown;
  servico?: unknown;
  shape_id?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  velocidade?: unknown;
  datetime?: unknown;
  [campo: string]: unknown;
};
type MinutoGps = { minuto_utc: string; registros: RegistroBruto[] };

/** Ids como texto; vazio vira null. Nunca converte para número (há zeros à esquerda). */
function texto(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const t = String(v).trim();
  return t === "" ? null : t;
}

async function* linhasGz(arquivo: string): AsyncGenerator<string> {
  const rl = readline.createInterface({
    input: fs.createReadStream(arquivo).pipe(zlib.createGunzip()),
    crlfDelay: Infinity,
  });
  for await (const l of rl) if (l.trim()) yield l;
}

async function* lerCsv(
  stream: NodeJS.ReadableStream,
): AsyncGenerator<Record<string, string>> {
  const parser = stream.pipe(
    parse({ columns: true, bom: true, skip_empty_lines: true }),
  );
  for await (const r of parser) yield r as Record<string, string>;
}

function mediana(valores: number[]): number {
  const o = [...valores].sort((a, b) => a - b);
  const m = o.length >> 1;
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}

function agrupa<T>(itens: T[], chave: (t: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const i of itens) {
    const k = chave(i);
    const lista = m.get(k);
    if (lista) lista.push(i);
    else m.set(k, [i]);
  }
  return m;
}

function adiciona(m: Map<string, number[]>, k: string, v: number) {
  const lista = m.get(k);
  if (lista) lista.push(v);
  else m.set(k, [v]);
}

async function emLotes<T>(linhas: T[], grava: (lote: T[]) => Promise<unknown>) {
  for (let i = 0; i < linhas.length; i += LOTE)
    await grava(linhas.slice(i, i + LOTE));
}

const fmt = (n: number) => n.toLocaleString("pt-BR");

// ---------------------------------------------------------------- 1. GPS dos exemplos

async function lerGpsExemplos() {
  const pastas = fs
    .readdirSync(DIR_EXEMPLOS)
    .filter((p) => p.startsWith("linha-"))
    .sort();
  const minutos: MinutoGps[] = [];
  for (const p of pastas) {
    for await (const l of linhasGz(path.join(DIR_EXEMPLOS, p, "gps.jsonl.gz")))
      minutos.push(JSON.parse(l));
  }
  // Em ordem de recebimento: entre registros idênticos fica o do menor minuto_utc.
  minutos.sort((a, b) =>
    a.minuto_utc < b.minuto_utc ? -1 : a.minuto_utc > b.minuto_utc ? 1 : 0,
  );

  const stats = {
    lidos: 0,
    semVeiculo: 0,
    semPosicao: 0,
    semDatetime: 0,
    foraDoMunicipio: 0,
    repetidos: 0,
  };
  const vistos = new Set<string>();
  const registros: (typeof s.registroGps.$inferInsert)[] = [];
  const shapesPorServico = new Map<string, Map<string, number>>();

  for (const m of minutos) {
    const minuto = new Date(m.minuto_utc);
    for (const r of m.registros) {
      stats.lidos++;
      const id_veiculo = texto(r.id_veiculo);
      if (!id_veiculo) {
        stats.semVeiculo++;
        continue;
      }
      const lat = r.latitude;
      const lon = r.longitude;
      if (typeof lat !== "number" || typeof lon !== "number") {
        stats.semPosicao++;
        continue;
      }
      const datetime =
        typeof r.datetime === "string" ? new Date(r.datetime) : null;
      if (!datetime || Number.isNaN(datetime.getTime())) {
        stats.semDatetime++;
        continue;
      }
      if (!dentroDoMunicipio(lat, lon)) {
        stats.foraDoMunicipio++;
        continue;
      }
      const chave = JSON.stringify(r, Object.keys(r).sort());
      if (vistos.has(chave)) {
        stats.repetidos++;
        continue;
      }
      vistos.add(chave);

      const servico = texto(r.servico);
      const shape_id = texto(r.shape_id);
      registros.push({
        id_veiculo,
        servico,
        shape_id,
        lat,
        lon,
        velocidade: typeof r.velocidade === "number" ? r.velocidade : null,
        datetime,
        minuto_utc: minuto,
      });
      if (servico && shape_id) {
        const porShape =
          shapesPorServico.get(servico) ?? new Map<string, number>();
        porShape.set(shape_id, (porShape.get(shape_id) ?? 0) + 1);
        shapesPorServico.set(servico, porShape);
      }
    }
  }
  return { registros, stats, shapesPorServico, minutos: minutos.length };
}

// ---------------------------------------------------------------- 2. GTFS (só os traçados usados)

type InfoShape = {
  trip_id: string;
  servico: string;
  route_id: string;
  direction_id: number | null;
  destino: string;
};

async function lerGtfs(shapesAlvo: Set<string>) {
  const zip = new StreamZip.async({ file: ARQ_GTFS });
  try {
    // Primeiro trip de cada shape no trips.txt, como em chegadas_observadas.py.
    const info = new Map<string, InfoShape>();
    for await (const r of lerCsv(await zip.stream("trips.txt"))) {
      if (!shapesAlvo.has(r.shape_id) || info.has(r.shape_id)) continue;
      info.set(r.shape_id, {
        trip_id: r.trip_id,
        servico: r.trip_short_name,
        route_id: r.route_id,
        direction_id: r.direction_id === "" ? null : Number(r.direction_id),
        destino: r.trip_headsign,
      });
    }

    const routeIds = new Set([...info.values()].map((i) => i.route_id));
    const nomeDaRota = new Map<string, string>();
    for await (const r of lerCsv(await zip.stream("routes.txt"))) {
      if (routeIds.has(r.route_id))
        nomeDaRota.set(r.route_id, r.route_long_name || r.route_short_name);
    }

    const shapeDoTrip = new Map(
      [...info].map(([shape, i]) => [i.trip_id, shape]),
    );
    const sequencias = new Map<
      string,
      { sequencia: number; stop_id: string }[]
    >();
    for await (const r of lerCsv(await zip.stream("stop_times.txt"))) {
      const shape = shapeDoTrip.get(r.trip_id);
      if (!shape) continue;
      const lista = sequencias.get(shape) ?? [];
      lista.push({ sequencia: Number(r.stop_sequence), stop_id: r.stop_id });
      sequencias.set(shape, lista);
    }

    const pontos = new Map<
      string,
      { nome: string; lat: number; lon: number }
    >();
    for await (const r of lerCsv(await zip.stream("stops.txt"))) {
      pontos.set(r.stop_id, {
        nome: r.stop_name,
        lat: Number(r.stop_lat),
        lon: Number(r.stop_lon),
      });
    }

    const pontosDoShape = new Map<
      string,
      { seq: number; lat: number; lon: number }[]
    >();
    for await (const r of lerCsv(await zip.stream("shapes.txt"))) {
      if (!info.has(r.shape_id)) continue;
      const lista = pontosDoShape.get(r.shape_id) ?? [];
      lista.push({
        seq: Number(r.shape_pt_sequence),
        lat: Number(r.shape_pt_lat),
        lon: Number(r.shape_pt_lon),
      });
      pontosDoShape.set(r.shape_id, lista);
    }
    return { info, nomeDaRota, sequencias, pontos, pontosDoShape };
  } finally {
    await zip.close();
  }
}

// ---------------------------------------------------------------- 3. Histórico de chegadas

export type Chegada = {
  dia: string;
  id_veiculo: string;
  shape_id: string;
  idx: number;
  stop_id: string;
  t: number;
};

async function lerHistorico(ordemPorShape: Map<string, Map<string, number>>) {
  const chegadas: Chegada[] = [];
  let lidas = 0;
  let semPonto = 0;
  for (const dia of DIAS_HISTORICO) {
    if (dia === DIA_DEMO)
      throw new Error(
        `O dia da demo (${DIA_DEMO}) não pode entrar como histórico.`,
      );
    const arquivo = path.join(
      DIR_HISTORICO,
      `chegadas-observadas-${dia}.csv.gz`,
    );
    for await (const r of lerCsv(
      fs.createReadStream(arquivo).pipe(zlib.createGunzip()),
    )) {
      if (!r.chegada_observada.startsWith(dia)) {
        throw new Error(
          `${arquivo}: chegada fora do dia ${dia} (${r.chegada_observada}).`,
        );
      }
      const ordem = ordemPorShape.get(r.shape_id);
      if (!ordem) continue;
      lidas++;
      const idx = ordem.get(`${Number(r.stop_sequence)}|${r.stop_id}`);
      if (idx === undefined) {
        semPonto++;
        continue;
      }
      chegadas.push({
        dia,
        id_veiculo: r.id_veiculo,
        shape_id: r.shape_id,
        idx,
        stop_id: r.stop_id,
        t: Date.parse(r.chegada_observada),
      });
    }
  }
  return { chegadas, lidas, semPonto };
}

/** Tempo entre pontos consecutivos do mesmo veículo e volta. Faixa = faixa da passagem na origem. */
export function calculaTempoTrecho(chegadas: Chegada[]) {
  const amostras = new Map<string, number[]>();
  for (const lista of agrupa(
    chegadas,
    (c) => `${c.dia}|${c.id_veiculo}|${c.shape_id}`,
  ).values()) {
    lista.sort((a, b) => a.t - b.t || a.idx - b.idx);
    for (let i = 1; i < lista.length; i++) {
      const a = lista[i - 1];
      const b = lista[i];
      // Índice que não cresce = nova volta; índice que pula = trecho sem observação. Nos dois, sem amostra.
      if (b.idx !== a.idx + 1) continue;
      const dt = (b.t - a.t) / 1000;
      if (dt <= 0) continue;
      adiciona(
        amostras,
        `${a.shape_id}|${a.stop_id}|${b.stop_id}|${faixa15(new Date(a.t))}`,
        dt,
      );
      adiciona(amostras, `${a.shape_id}|${a.stop_id}|${b.stop_id}|-1`, dt);
    }
  }
  return [...amostras].map(([k, v]) => {
    const [shape_id, de_stop, para_stop, faixa] = k.split("|");
    return {
      shape_id,
      de_stop,
      para_stop,
      faixa_15min: Number(faixa),
      mediana_s: Math.round(mediana(v)),
      amostras: v.length,
    };
  });
}

/** Intervalo entre passagens consecutivas no mesmo ponto e traçado. Faixa = faixa da passagem que fecha. */
export function calculaIntervaloTipico(chegadas: Chegada[]) {
  const amostras = new Map<string, number[]>();
  let mesmaPassagem = 0;
  for (const lista of agrupa(
    chegadas,
    (c) => `${c.dia}|${c.shape_id}|${c.stop_id}`,
  ).values()) {
    lista.sort((a, b) => a.t - b.t);
    const ultimaPorVeiculo = new Map<string, number>([
      [lista[0].id_veiculo, lista[0].t],
    ]);
    let anterior = lista[0];
    for (let i = 1; i < lista.length; i++) {
      const atual = lista[i];
      const dt = (atual.t - anterior.t) / 1000;
      const ultima = ultimaPorVeiculo.get(atual.id_veiculo);
      if (
        ultima !== undefined &&
        (atual.t - ultima) / 1000 < MESMA_PASSAGEM_S
      ) {
        mesmaPassagem++;
        continue;
      }
      ultimaPorVeiculo.set(atual.id_veiculo, atual.t);
      if (dt >= 0) {
        adiciona(
          amostras,
          `${atual.stop_id}|${atual.shape_id}|${faixa15(new Date(atual.t))}`,
          dt,
        );
        adiciona(amostras, `${atual.stop_id}|${atual.shape_id}|-1`, dt);
      }
      anterior = atual;
    }
  }
  const linhas = [...amostras].map(([k, v]) => {
    const [stop_id, shape_id, faixa] = k.split("|");
    return {
      stop_id,
      shape_id,
      faixa_15min: Number(faixa),
      mediana_s: Math.round(mediana(v)),
      amostras: v.length,
    };
  });
  return { linhas, mesmaPassagem };
}

// ---------------------------------------------------------------- principal

export async function carregarDados() {
  const inicio = Date.now();

  // 1. GPS e descoberta dos traçados
  const gps = await lerGpsExemplos();
  console.log(
    `GPS dos exemplos: ${gps.minutos} minutos, ${fmt(gps.stats.lidos)} registros lidos`,
  );
  console.log(
    `  descartados: ${gps.stats.repetidos} idênticos repetidos, ${gps.stats.foraDoMunicipio} fora do município, ` +
      `${gps.stats.semPosicao} sem posição, ${gps.stats.semDatetime} sem datetime, ${gps.stats.semVeiculo} sem veículo`,
  );

  const shapesNoGps = new Map<string, string>(); // shape -> servico com mais registros nele
  for (const [servico, porShape] of gps.shapesPorServico) {
    for (const [shape, n] of porShape) {
      const atual = shapesNoGps.get(shape);
      if (!atual || (gps.shapesPorServico.get(atual)?.get(shape) ?? 0) < n)
        shapesNoGps.set(shape, servico);
    }
  }

  // 2. GTFS
  const gtfs = await lerGtfs(new Set(shapesNoGps.keys()));
  const shapes = [...shapesNoGps]
    .filter(([shape, servico]) => {
      const i = gtfs.info.get(shape);
      if (!i)
        console.log(
          `  shape ${shape} (linha ${servico}) não existe no GTFS: ignorado`,
        );
      else if (i.servico !== servico)
        console.log(
          `  shape ${shape} é da linha ${i.servico} no GTFS, não ${servico}: ignorado`,
        );
      return i?.servico === servico;
    })
    .map(([shape]) => shape)
    .sort(
      (a, b) =>
        gtfs.info.get(a)!.servico.localeCompare(gtfs.info.get(b)!.servico) ||
        a.localeCompare(b),
    );

  const servicos = [
    ...new Set(shapes.map((sh) => gtfs.info.get(sh)!.servico)),
  ].sort();
  const linhas = servicos.map((servico) => {
    const route_id = gtfs.info.get(
      shapes.find((sh) => gtfs.info.get(sh)!.servico === servico)!,
    )!.route_id;
    return {
      servico,
      nome: gtfs.nomeDaRota.get(route_id) ?? servico,
      route_id,
    };
  });

  console.log(
    `\nTraçados das linhas ${servicos.join(", ")} (${shapes.length} shape_id):`,
  );
  const trajetos: (typeof s.trajeto.$inferInsert)[] = [];
  const pontosTrajeto: (typeof s.pontoTrajeto.$inferInsert)[] = [];
  const ordemPorShape = new Map<string, Map<string, number>>();
  for (const shape of shapes) {
    const i = gtfs.info.get(shape)!;
    const pts = (gtfs.pontosDoShape.get(shape) ?? []).sort(
      (a, b) => a.seq - b.seq,
    );
    const tracado = montaTracado(pts);
    const sequencia = gtfs.sequencias.get(shape) ?? [];
    const noTracado = pontosNoTracado(sequencia, gtfs.pontos, tracado);
    const comprimento = tracado.d[tracado.d.length - 1] ?? 0;
    trajetos.push({
      shape_id: shape,
      servico: i.servico,
      direction_id: i.direction_id,
      destino: i.destino,
      comprimento_m: comprimento,
      geometria: pts.map((p, k) => ({
        lat: p.lat,
        lon: p.lon,
        d: Math.round(tracado.d[k] * 100) / 100,
      })),
    });
    for (const p of noTracado) pontosTrajeto.push({ shape_id: shape, ...p });
    ordemPorShape.set(
      shape,
      new Map(noTracado.map((p, k) => [`${p.sequencia}|${p.stop_id}`, k])),
    );
    console.log(
      `  ${i.servico.padEnd(4)} ${shape.padEnd(38)} → ${i.destino.padEnd(22)} ` +
        `${String(noTracado.length).padStart(3)} de ${String(sequencia.length).padStart(3)} pontos, ${(comprimento / 1000).toFixed(1)} km, ` +
        `${fmt(gps.shapesPorServico.get(i.servico)?.get(shape) ?? 0)} registros de GPS`,
    );
  }

  const stopIds = new Set(pontosTrajeto.map((p) => p.stop_id));
  const pontos = [...stopIds].sort().map((stop_id) => {
    const p = gtfs.pontos.get(stop_id)!;
    return { stop_id, nome: p.nome, lat: p.lat, lon: p.lon };
  });
  const veiculos = [...new Set(gps.registros.map((r) => r.id_veiculo))]
    .sort()
    .map((id_veiculo) => ({ id_veiculo }));

  // 3. Histórico de 07/11 e 14/11
  const hist = await lerHistorico(ordemPorShape);
  const tempos = calculaTempoTrecho(hist.chegadas);
  const intervalos = calculaIntervaloTipico(hist.chegadas);
  console.log(
    `\nHistórico (${DIAS_HISTORICO.join(" e ")}): ${fmt(hist.lidas)} chegadas nesses traçados`,
  );
  console.log(
    `  sanidade: ${hist.semPonto} chegadas sem ponto correspondente em ponto_trajeto (esperado: 0)`,
  );
  console.log(
    `  ${intervalos.mesmaPassagem} repetições do mesmo veículo no mesmo ponto em < ${MESMA_PASSAGEM_S / 60} min ignoradas`,
  );

  return {
    inicio,
    linhas,
    trajetos,
    pontos,
    pontosTrajeto,
    veiculos,
    gps,
    tempos,
    intervalos,
  };
}

async function main() {
  const { db, sqlClient } = await import("@/lib/db");
  try {
    const {
      inicio,
      linhas,
      trajetos,
      pontos,
      pontosTrajeto,
      veiculos,
      gps,
      tempos,
      intervalos,
    } = await carregarDados();

    // 4. Grava tudo numa transação: se algo falhar, o banco fica como estava.
    await db.transaction(async (tx) => {
      const nomes = TABELAS_RECRIADAS.map((t) => `"${getTableName(t)}"`).join(
        ", ",
      );
      await tx.execute(
        sql.raw(`TRUNCATE TABLE ${nomes} RESTART IDENTITY CASCADE`),
      );
      await emLotes(linhas, (l) => tx.insert(s.linha).values(l));
      await emLotes(trajetos, (l) => tx.insert(s.trajeto).values(l));
      await emLotes(pontos, (l) => tx.insert(s.ponto).values(l));
      await emLotes(pontosTrajeto, (l) => tx.insert(s.pontoTrajeto).values(l));
      await emLotes(veiculos, (l) => tx.insert(s.veiculo).values(l));
      await emLotes(gps.registros, (l) => tx.insert(s.registroGps).values(l));
      await emLotes(tempos, (l) => tx.insert(s.tempoTrecho).values(l));
      await emLotes(intervalos.linhas, (l) =>
        tx.insert(s.intervaloTipico).values(l),
      );
      await tx
        .update(s.relogio)
        .set({
          rodada_id: randomUUID(),
          estado: null,
          processado_ate: new Date(INICIO_DADOS),
          inicio_real: new Date(),
          inicio_simulado: INICIO_REPLAY,
          pausado: true,
          velocidade: 1,
          cenario: "real",
        })
        .where(eq(s.relogio.id, 1));
    });
    console.log(
      "Base recriada. Execute db:atualizar para gerar as entradas sintéticas.",
    );

    // 5. Contagem de cada tabela
    console.log("\nContagem por tabela:");
    const tabelas = (Object.values(s) as unknown[]).filter((v): v is PgTable =>
      is(v, PgTable),
    );
    for (const t of tabelas) {
      const [{ n }] = await db.execute<{ n: number }>(
        sql`select count(*)::int as n from ${t}`,
      );
      console.log(`  ${getTableName(t).padEnd(18)} ${fmt(n).padStart(8)}`);
    }

    // 6. Conferência: intervalo típico no Botafogo, linha 483 sentido Penha, 10h às 11h30
    const [traj] = await db
      .select()
      .from(s.trajeto)
      .where(
        and(
          eq(s.trajeto.servico, CONFERENCIA.servico),
          eq(s.trajeto.destino, CONFERENCIA.destino),
        ),
      );
    const [pto] = await db
      .select()
      .from(s.ponto)
      .where(eq(s.ponto.stop_id, CONFERENCIA.stop_id));
    if (!traj || !pto) {
      console.log(
        `\nConferência: traçado ${CONFERENCIA.servico} → ${CONFERENCIA.destino} ou ponto ${CONFERENCIA.stop_id} não encontrado.`,
      );
    } else {
      const it = await db
        .select()
        .from(s.intervaloTipico)
        .where(
          and(
            eq(s.intervaloTipico.stop_id, pto.stop_id),
            eq(s.intervaloTipico.shape_id, traj.shape_id),
            gte(s.intervaloTipico.faixa_15min, CONFERENCIA.deFaixa),
            lt(s.intervaloTipico.faixa_15min, CONFERENCIA.ateFaixa),
          ),
        );
      const porFaixa = new Map(it.map((r) => [r.faixa_15min, r]));
      console.log(
        `\nIntervalo típico em ${pto.nome} (${pto.stop_id}), linha ${traj.servico} sentido ${traj.destino} (${traj.shape_id}):`,
      );
      for (let f = CONFERENCIA.deFaixa; f < CONFERENCIA.ateFaixa; f += 15) {
        const r = porFaixa.get(f);
        const valor = r
          ? `${(r.mediana_s / 60).toFixed(1).replace(".", ",")} min (${r.amostras} amostra${r.amostras > 1 ? "s" : ""})`
          : "sem amostras";
        console.log(`  ${formataFaixa(f)}  ${valor}`);
      }
    }

    console.log(`\nPronto em ${((Date.now() - inicio) / 1000).toFixed(1)} s.`);
  } finally {
    await sqlClient.end();
  }
}

if (process.argv[1]?.endsWith("preprocess.ts")) {
  if (!process.argv.includes("--recriar")) {
    console.error(
      "Carga destrutiva desabilitada por padrão. Use npm run preprocess -- --recriar somente para recriar a base. Use db:atualizar para preservar a operação.",
    );
    process.exitCode = 1;
  } else {
    main().catch((e) => {
      console.error(e);
      process.exitCode = 1;
    });
  }
}
