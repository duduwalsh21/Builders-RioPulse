import { and, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { buscarNoGtfs, normalizar } from "./rotas";
import type { Destino, Rede } from "./types";

export async function buscarDestino(
  texto: string,
  rede: Rede,
): Promise<Destino[]> {
  const local = buscarNoGtfs(rede, texto);
  if (local.length) return local;
  const chave = normalizar(texto),
    cutoff = new Date(Date.now() - 30 * 86400000);
  const cached = await db
    .select()
    .from(s.geocache)
    .where(and(eq(s.geocache.chave, chave), gt(s.geocache.criado_em, cutoff)));
  if (cached[0]) return cached[0].resultado;
  // Trava distribuída: instâncias distintas compartilham o mesmo limite global.
  return db
    .transaction(async (tx) => {
      await tx.execute(sql`set local lock_timeout = '1s'`);
      await tx
        .insert(s.consumoIa)
        .values({ dia: "nominatim" })
        .onConflictDoNothing();
      const [gate] = await tx
        .select()
        .from(s.consumoIa)
        .where(eq(s.consumoIa.dia, "nominatim"))
        .for("update");
      const [hit] = await tx
        .select()
        .from(s.geocache)
        .where(
          and(eq(s.geocache.chave, chave), gt(s.geocache.criado_em, cutoff)),
        );
      if (hit) return hit.resultado;
      if (gate.lease_ate && gate.lease_ate.getTime() > Date.now())
        throw new HttpError(
          429,
          "A busca de endereço está ocupada. Tente novamente em instantes.",
        );
      let found: Destino[] | null = null;
      try {
        const url = new URL(
          "search",
          process.env.NOMINATIM_URL || "https://nominatim.openstreetmap.org/",
        );
        url.search = new URLSearchParams({
          q: `${texto}, Rio de Janeiro`,
          format: "jsonv2",
          limit: "5",
          countrycodes: "br",
          viewbox: "-43.8,-22.7,-43.0,-23.1",
          bounded: "1",
        }).toString();
        const response = await fetch(url, {
          headers: {
            "User-Agent":
              process.env.NOMINATIM_USER_AGENT || "RioPulse-PontoVivo-Demo/0.1",
            "Accept-Language": "pt-BR",
          },
          signal: AbortSignal.timeout(4500),
          cache: "no-store",
        });
        if (response.ok) {
          const rows = z
            .array(
              z.object({
                display_name: z.string(),
                lat: z.coerce.number(),
                lon: z.coerce.number(),
              }),
            )
            .parse(await response.json());
          found = rows.map((r) => ({
            nome: r.display_name,
            lat: r.lat,
            lon: r.lon,
            origem: "OpenStreetMap",
          }));
          await tx
            .insert(s.geocache)
            .values({ chave, resultado: found })
            .onConflictDoUpdate({
              target: s.geocache.chave,
              set: { resultado: found, criado_em: new Date() },
            });
        }
      } catch {
        /* A falha também consome o intervalo global. */
      }
      await tx
        .update(s.consumoIa)
        .set({ lease_ate: new Date(Date.now() + 1000) })
        .where(eq(s.consumoIa.dia, "nominatim"));
      return found;
    })
    .then((found) => {
      if (found === null)
        throw new HttpError(
          503,
          "A busca de endereço está indisponível. Tente o nome de uma parada.",
        );
      return found;
    });
}
