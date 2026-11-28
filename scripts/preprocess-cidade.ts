import "./env";
import fs from "node:fs/promises";
import StreamZip from "node-stream-zip";
import { parse } from "csv-parse";
import { sql } from "drizzle-orm";
import { db, schema as s, sqlClient } from "@/lib/db";
import type { Calendario, Padrao, Parada } from "@/lib/transporte/types";

const seconds = (v: string) =>
  v.split(":").reduce((a, b) => a * 60 + Number(b), 0);
async function main() {
  const zip = new StreamZip.async({
    file: "data/referencias/gtfs_schedule.zip",
  });
  async function* rows(name: string): AsyncGenerator<Record<string, string>> {
    const stream = await zip.stream(name);
    for await (const row of stream.pipe(parse({ columns: true, bom: true })))
      yield row;
  }
  try {
    const stops: Parada[] = [];
    for await (const r of rows("stops.txt"))
      stops.push({
        stop_id: r.stop_id,
        nome: r.stop_name,
        lat: +r.stop_lat,
        lon: +r.stop_lon,
      });
    const routes = new Map<string, string>();
    for await (const r of rows("routes.txt"))
      routes.set(r.route_id, r.route_short_name);
    const trips = new Map<string, Record<string, string>>();
    const groups = new Map<string, Map<string, string[]>>();
    for await (const r of rows("trips.txt")) {
      trips.set(r.trip_id, r);
      const key = `${r.route_id}|${r.direction_id || "0"}`;
      if (!groups.has(key)) groups.set(key, new Map());
      const shapes = groups.get(key)!;
      if (!shapes.has(r.shape_id)) shapes.set(r.shape_id, []);
      shapes.get(r.shape_id)!.push(r.trip_id);
    }
    const patterns: Padrao[] = [],
      representatives = new Map<string, Padrao>(),
      tripPattern = new Map<string, Padrao>();
    for (const [key, shapes] of groups) {
      // Shape mais frequente, desempate estável. Não promete cobrir variantes de uma linha.
      const ids = [...shapes.entries()]
        .sort(
          (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]),
        )[0][1]
        .sort();
      const trip = trips.get(ids[0])!;
      const p: Padrao = {
        id: key,
        route_id: trip.route_id,
        linha: routes.get(trip.route_id)!,
        sentido: trip.direction_id || "0",
        destino: trip.trip_headsign,
        viagem: trip.trip_id,
        pontos: [],
        frequencias: [],
      };
      patterns.push(p);
      representatives.set(trip.trip_id, p);
      for (const id of ids) tripPattern.set(id, p);
    }
    const sequences = new Map<
      string,
      { seq: number; id: string; time: number }[]
    >();
    let stopTimesRead = 0;
    for await (const r of rows("stop_times.txt")) {
      stopTimesRead++;
      if (representatives.has(r.trip_id)) {
        if (!sequences.has(r.trip_id)) sequences.set(r.trip_id, []);
        sequences
          .get(r.trip_id)!
          .push({
            seq: +r.stop_sequence,
            id: r.stop_id,
            time: seconds(r.departure_time || r.arrival_time),
          });
      }
    }
    for (const [id, p] of representatives) {
      const seq = sequences.get(id)!.sort((a, b) => a.seq - b.seq);
      p.pontos = seq.map((r) => ({ id: r.id, offset: r.time - seq[0].time }));
    }
    const seen = new Set<string>();
    for await (const r of rows("frequencies.txt")) {
      const p = tripPattern.get(r.trip_id);
      if (!p) continue;
      const f = {
        servico: trips.get(r.trip_id)!.service_id,
        inicio: seconds(r.start_time),
        fim: seconds(r.end_time),
        intervalo: +r.headway_secs,
      };
      const key = `${p.id}|${JSON.stringify(f)}`;
      if (!seen.has(key) && f.intervalo > 0) {
        p.frequencias.push(f);
        seen.add(key);
      }
    }
    const calendars: Calendario[] = [];
    for await (const r of rows("calendar.txt"))
      calendars.push({
        id: r.service_id,
        inicio: r.start_date,
        fim: r.end_date,
        dias: [
          "sunday",
          "monday",
          "tuesday",
          "wednesday",
          "thursday",
          "friday",
          "saturday",
        ].map((d) => +r[d]),
        excecoes: {},
      });
    for await (const r of rows("calendar_dates.txt")) {
      let c = calendars.find((c) => c.id === r.service_id);
      if (!c) {
        c = {
          id: r.service_id,
          inicio: "00000000",
          fim: "00000000",
          dias: Array(7).fill(0),
          excecoes: {},
        };
        calendars.push(c);
      }
      c.excecoes[r.date] = +r.exception_type;
    }
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(4832027)`);
      for (let i = 0; i < stops.length; i += 500)
        await tx
          .insert(s.gtfsPonto)
          .values(stops.slice(i, i + 500))
          .onConflictDoUpdate({
            target: s.gtfsPonto.stop_id,
            set: {
              nome: sql`excluded.nome`,
              lat: sql`excluded.lat`,
              lon: sql`excluded.lon`,
            },
          });
      await tx.delete(s.gtfsPadrao);
      await tx.delete(s.gtfsCalendario);
      for (let i = 0; i < patterns.length; i += 100)
        await tx
          .insert(s.gtfsPadrao)
          .values(
            patterns.slice(i, i + 100).map((p) => ({ id: p.id, dados: p })),
          );
      await tx
        .insert(s.gtfsCalendario)
        .values(calendars.map((c) => ({ id: c.id, dados: c })));
    });
    const report = {
      paradas: stops.length,
      padroes_linha_sentido: patterns.length,
      sequencias_compactas: patterns.reduce((n, p) => n + p.pontos.length, 0),
      stop_times_lidos: stopTimesRead,
      stop_times_persistidos: 0,
      frequencias: seen.size,
      bytes_json: Buffer.byteLength(
        JSON.stringify({ stops, patterns, calendars }),
      ),
      criterio:
        "Shape mais frequente por route_id/direction_id; viagem de menor trip_id nesse shape. Calendário e frequências de viagens desse shape. Caminhadas em linha reta, não navegação viária.",
    };
    await fs.mkdir("reports", { recursive: true });
    await fs.writeFile(
      "reports/gtfs-cidade.json",
      JSON.stringify(report, null, 2),
    );
    console.log(report);
  } finally {
    await zip.close();
  }
}
main()
  .catch(() => {
    console.error(
      "Falha na carga GTFS compacta. Verifique o arquivo e a conexão do banco.",
    );
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
