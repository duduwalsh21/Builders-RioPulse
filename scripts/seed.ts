// Seed idempotente: usuário de demonstração e a linha única do relógio (pausado no início do replay).
// Uso: npm run db:seed
import "./env";
import { eq } from "drizzle-orm";
import { db, sqlClient } from "@/lib/db";
import { relogio, usuario, cartaoDemo } from "@/lib/db/schema";
import { CARTAO_EDUARDO } from "@/lib/motor/sintetico";
import { INICIO_REPLAY } from "@/lib/motor/tempo";

const NOME_DEMO = "Eduardo";

async function main() {
  const existente = await db
    .select()
    .from(usuario)
    .where(eq(usuario.nome, NOME_DEMO))
    .limit(1);
  const demo =
    existente[0] ??
    (await db.insert(usuario).values({ nome: NOME_DEMO }).returning())[0];
  console.log(
    `usuário de demonstração: id ${demo.id} (${existente[0] ? "já existia" : "criado"})`,
  );
  await db
    .insert(cartaoDemo)
    .values({ id: CARTAO_EDUARDO, usuario_id: demo.id })
    .onConflictDoNothing();

  const criado = await db
    .insert(relogio)
    .values({
      id: 1,
      inicio_real: new Date(),
      inicio_simulado: INICIO_REPLAY,
      velocidade: 1,
      pausado: true,
    })
    .onConflictDoNothing()
    .returning();
  console.log(
    criado.length
      ? `relógio criado, pausado em ${INICIO_REPLAY.toISOString()}`
      : "relógio já existia",
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
