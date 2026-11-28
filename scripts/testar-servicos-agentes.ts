import "./env";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema as s, sqlClient } from "@/lib/db";
import { buscarDestino } from "@/lib/transporte/destino";
import { carregarRede } from "@/lib/transporte/rede";
import { confirmarLembrete } from "@/lib/lembretes";
import { usuarioDemo } from "@/lib/assistente";
async function main() {
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(process.env.DATABASE_URL!).hostname,
    )
  )
    throw new Error("Use banco local.");
  const rede = await carregarRede(),
    realFetch = globalThis.fetch;
  let requests = 0;
  const q = `teste agente ${randomUUID().replaceAll("-", "")}`;
  try {
    globalThis.fetch = async (_url, init) => {
      requests++;
      assert(
        (init?.headers as Record<string, string>)["User-Agent"].includes(
          "RioPulse",
        ),
      );
      return Response.json([
        {
          display_name: "Destino controlado no teste",
          lat: "-22.95",
          lon: "-43.18",
        },
      ]);
    };
    const local = await buscarDestino("Copacabana", rede);
    assert(local.length);
    assert.equal(requests, 0);
    const a = await buscarDestino(q, rede);
    assert.equal(a[0].origem, "OpenStreetMap");
    assert.equal(requests, 1);
    await buscarDestino(q, rede);
    assert.equal(requests, 1, "Cache deve evitar nova requisição");
    await assert.rejects(() => buscarDestino(q + " novo", rede), /ocupada/);
    assert.equal(
      requests,
      1,
      "Gate global deve bloquear a segunda chamada no mesmo segundo",
    );
  } finally {
    globalThis.fetch = realFetch;
    await db.delete(s.geocache).where(eq(s.geocache.chave, q));
  }
  const [clock] = await db.select().from(s.relogio).where(eq(s.relogio.id, 1));
  const user = await usuarioDemo(),
    id = randomUUID(),
    old = randomUUID();
  await db.insert(s.propostaLembrete).values([
    {
      id,
      usuario_id: user,
      rodada_id: clock.rodada_id,
      stop_id: "2020O00082C0",
      servico: "483",
      antecedencia_min: 5,
      expira_em: new Date(Date.now() + 60000),
    },
    {
      id: old,
      usuario_id: user,
      rodada_id: "rodada-anterior-teste",
      stop_id: "2020O00082C0",
      servico: "483",
      antecedencia_min: 5,
      expira_em: new Date(Date.now() + 60000),
    },
  ]);
  try {
    const before = await db
      .select()
      .from(s.lembrete)
      .where(
        and(
          eq(s.lembrete.usuario_id, user),
          eq(s.lembrete.rodada_id, clock.rodada_id),
        ),
      );
    const results = await Promise.all([
      confirmarLembrete(id),
      confirmarLembrete(id),
    ]);
    assert.equal(results[0].id, results[1].id);
    assert.equal(results.filter((x) => !x.ja_confirmado).length, 1);
    const after = await db
      .select()
      .from(s.lembrete)
      .where(
        and(
          eq(s.lembrete.usuario_id, user),
          eq(s.lembrete.rodada_id, clock.rodada_id),
        ),
      );
    assert.equal(after.length, before.length + 1);
    await assert.rejects(() => confirmarLembrete(old), /expirou/);
    await db.delete(s.lembrete).where(eq(s.lembrete.id, results[0].id));
  } finally {
    await db
      .delete(s.propostaLembrete)
      .where(inArray(s.propostaLembrete.id, [id, old]));
  }
  console.log(
    "Serviços: GTFS primeiro, cache, limite global de geocodificação, confirmação concorrente única e invalidação de proposta antiga verificados sem IA ou rede externa.",
  );
}
main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : "Falha");
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
