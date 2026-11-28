import { db, schema as s } from "@/lib/db";
import type { Rede } from "./types";
let cache: { rede: Rede; ate: number } | undefined;
export async function carregarRede(): Promise<Rede> {
  if (cache && cache.ate > Date.now()) return cache.rede;
  const [pontos, patterns, calendars] = await Promise.all([
    db.select().from(s.gtfsPonto),
    db.select().from(s.gtfsPadrao),
    db.select().from(s.gtfsCalendario),
  ]);
  if (!patterns.length) throw new Error("GTFS_CIDADE_AUSENTE");
  const rede = {
    pontos,
    padroes: patterns.map((p) => p.dados),
    calendarios: calendars.map((c) => c.dados),
  };
  cache = { rede, ate: Date.now() + 60000 };
  return rede;
}
