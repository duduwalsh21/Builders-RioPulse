import "./env";
import assert from "node:assert/strict";
import fs from "node:fs";
import { eq, sql } from "drizzle-orm";
import { db, sqlClient, schema as s } from "@/lib/db";
import {
  controlarRelogio,
  tick,
  estadoPublico,
  snapshotEvento,
} from "@/lib/motor/repository";
import { decidir } from "@/lib/operacao";
import { investigar } from "@/lib/investigador";
import { operador, HttpError } from "@/lib/http";
const stop = "2020O00082C0";
async function main() {
  if (!process.argv.includes("--demo-local"))
    throw Error(
      "Este teste reinicia a rodada da demo. Use --demo-local somente na base de teste.",
    );
  const parsed = new URL(process.env.DATABASE_URL!);
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(parsed.hostname))
    throw Error("Use uma base local de teste.");
  const started = Date.now();
  await controlarRelogio("reiniciar", undefined, "real");
  const at = async (t: string) => {
    await db
      .update(s.relogio)
      .set({ inicio_simulado: new Date(t), pausado: true })
      .where(eq(s.relogio.id, 1));
    return tick();
  };
  const warm = await tick();
  assert.equal(warm.state.processado, Date.parse("2026-11-21T13:15:00Z"));
  assert.ok(
    warm.state.passagens.every((p) => p.disponivel_em <= warm.state.processado),
  );
  const gapState = await at("2026-11-21T14:00:00Z");
  const before = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(s.passagem);
  await Promise.all([tick(), tick(), tick()]);
  assert.deepEqual(
    await db.select({ n: sql<number>`count(*)::int` }).from(s.passagem),
    before,
  );
  let publicState = await estadoPublico(stop);
  const gap = publicState.eventos.find(
    (e) => e.tipo === "buraco" && e.shape_id === "ca49" && !e.resolvido_em,
  );
  assert.ok(gap, "Buraco da 483 precisa existir às 11h.");
  const snapshots = await Promise.all([
    snapshotEvento(gap.id),
    (async () => {
      await at("2026-11-21T14:00:30Z");
      return snapshotEvento(gap.id);
    })(),
  ]);
  for (const snapshot of snapshots) {
    assert.equal(snapshot.event.rodada_id, snapshot.state.rodada);
    assert.ok(
      (snapshot.event.evidencia as { observado_ate: number }).observado_ate <=
        snapshot.state.processado,
    );
  }
  const decisions = await Promise.allSettled([
    decidir(gap.id, {
      acao: "aceitou",
      publicar: true,
      texto:
        "Linha 483: intervalo maior que o habitual. Consulte as próximas chegadas.",
      pontos: [stop],
    }),
    decidir(gap.id, {
      acao: "aceitou",
      publicar: true,
      texto: "Duplicado",
      pontos: [stop],
    }),
  ]);
  assert.equal(decisions.filter((d) => d.status === "fulfilled").length, 1);
  publicState = await estadoPublico(stop);
  assert.equal(publicState.avisos.length, 1);
  await at("2026-11-21T14:19:00Z");
  publicState = await estadoPublico(stop);
  assert.equal(
    publicState.avisos.length,
    0,
    "Aviso deve expirar no relógio simulado.",
  );
  const bunch = publicState.eventos.find(
    (e) => e.tipo === "comboio" && e.shape_id === "ca49",
  );
  assert.ok(bunch);
  assert.equal((bunch.evidencia as { veiculos: string[] }).veiculos.length, 3);
  await decidir(bunch.id, {
    acao: "aceitou",
    publicar: false,
    texto: "",
    pontos: [],
  });
  const [closed] = await db
    .select()
    .from(s.evento)
    .where(eq(s.evento.id, bunch.id));
  assert.equal(closed.status, "encerrado_sem_aviso");
  if (!process.env.LLM_MODEL)
    await assert.rejects(
      () => investigar(bunch.id),
      (e: unknown) => e instanceof HttpError && e.status === 503,
    );
  const original = process.env.OPERATOR_TOKEN;
  process.env.OPERATOR_TOKEN = "teste-interno";
  assert.throws(
    () => operador(new Request("https://operacao.example")),
    /inválida/,
  );
  operador(
    new Request("https://operacao.example", {
      headers: { authorization: "Bearer teste-interno" },
    }),
  );
  if (original) process.env.OPERATOR_TOKEN = original;
  else delete process.env.OPERATOR_TOKEN;
  await controlarRelogio("reiniciar", undefined, "falhas_sinteticas");
  assert.equal((await db.select().from(s.evento)).length, 0);
  assert.equal((await db.select().from(s.decisao)).length, 0);
  assert.equal((await db.select().from(s.aviso)).length, 0);
  assert.ok(
    (
      await db
        .select({ n: sql<number>`count(*)::int` })
        .from(s.validacaoSintetica)
    )[0].n > 0,
  );
  const synthetic = await at("2026-11-21T13:48:00Z");
  const kinds = new Set(
    Object.values(synthetic.state.eventos).map((e) => e.tipo),
  );
  assert.ok(kinds.has("sem_gps_validacoes"));
  assert.ok(kinds.has("sem_tracado_validacoes"));
  await controlarRelogio("reiniciar", undefined, "real");
  await tick();
  const report = {
    ok: true,
    segundos: (Date.now() - started) / 1000,
    checks: [
      "causalidade",
      "tick concorrente idempotente",
      "buraco 483",
      "publicação humana",
      "decisão concorrente única",
      "expiração de aviso",
      "comboio de três ônibus",
      "encerramento sem aviso",
      "IA ausente em modo manual",
      "autorização",
      "reset em cascata",
      "templates preservados",
      "falhas sintéticas independentes",
    ],
    buraco_detectado_em: gap.detectado_em,
    passagens_comboio: (bunch.evidencia as { instantes: number[] }).instantes,
    rodada_anterior: gapState.state.rodada,
  };
  fs.writeFileSync(
    "reports/integracao.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report, null, 2));
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
