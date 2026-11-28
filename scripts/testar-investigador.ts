import "./env";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import { db, schema as s, sqlClient } from "@/lib/db";
import { controlarRelogio, tick } from "@/lib/motor/repository";
import { investigar, dossieSchema } from "@/lib/investigador";
const local = new Set(["localhost", "127.0.0.1", "[::1]"]);
async function main() {
  if (!local.has(new URL(process.env.DATABASE_URL!).hostname))
    throw new Error(
      "O teste altera o replay; permitido apenas no banco local.",
    );
  await controlarRelogio("reiniciar", undefined, "real");
  async function at(t: string) {
    await db
      .update(s.relogio)
      .set({
        inicio_simulado: new Date(`2026-11-21T${t}-03:00`),
        inicio_real: new Date(),
        pausado: true,
      })
      .where(eq(s.relogio.id, 1));
    return tick();
  }
  const initial = await at("10:35:00");
  const matching = () =>
    db
      .select()
      .from(s.evento)
      .where(
        and(
          eq(s.evento.rodada_id, initial.state.rodada),
          eq(s.evento.servico, "483"),
          eq(s.evento.stop_id, "2020O00082C0"),
          eq(s.evento.tipo, "buraco"),
        ),
      );
  const early = await matching();
  assert.equal(
    early.length,
    0,
    "O motor não pode antecipar o disparo do buraco.",
  );
  console.log(
    "10h35: nenhum buraco detectado neste ponto. Nenhuma chamada de IA realizada.",
  );
  await at("11:00:00");
  const [event] = await matching();
  assert(event, "Esperado evento real após o disparo da regra.");
  const steps = [];
  let result = await investigar(event.id);
  steps.push(result);
  while (result.pendente && steps.length < 5) {
    result = await investigar(event.id);
    steps.push(result);
  }
  const [invest] = await db
    .select()
    .from(s.investigacao)
    .where(eq(s.investigacao.evento_id, event.id));
  assert(invest);
  assert(invest.cursor <= 5);
  assert((invest.passos as unknown[]).length <= 5);
  if (invest.status === "concluida") dossieSchema.parse(invest.dossie);
  const report = {
    as_10h35: { eventos: early.length, chamadas_ia: 0 },
    disparo_real: event.detectado_em,
    evento: event.id,
    status: invest.status,
    passos: invest.passos,
    dossie: invest.dossie,
    erro: invest.erro,
    consumo: invest.consumo,
    chamadas_ia: (invest.consumo as unknown[]).length,
    requisicoes_para_concluir: steps.length,
  };
  await fs.writeFile(
    "reports/teste-investigador.json",
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
  assert.equal(
    invest.status,
    "concluida",
    "A investigação real não concluiu; consulte reports/teste-investigador.json.",
  );
  const again = await investigar(event.id);
  assert.equal(again.pendente, false);
  const rows = await db
    .select()
    .from(s.investigacao)
    .where(eq(s.investigacao.evento_id, event.id));
  assert.equal(rows.length, 1);
}
main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : "Falha no teste");
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
