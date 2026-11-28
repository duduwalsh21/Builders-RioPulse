import "./env";
import fs from "node:fs";
import { sqlClient } from "@/lib/db";
async function main() {
  const [size] =
    await sqlClient`select pg_database_size(current_database())::bigint as bytes`;
  const tables =
    await sqlClient`select relname as tabela, pg_total_relation_size(relid)::bigint as bytes from pg_catalog.pg_statio_user_tables order by pg_total_relation_size(relid) desc`;
  const report = {
    medido_em: new Date().toISOString(),
    bytes: Number(size.bytes),
    mib: Number((Number(size.bytes) / 1048576).toFixed(2)),
    limite_free_mb: 500,
    percentual_limite: Number(
      ((Number(size.bytes) / 500_000_000) * 100).toFixed(2),
    ),
    inclui_indices: true,
    tabelas: tables.map((t) => ({ ...t, bytes: Number(t.bytes) })),
  };
  fs.mkdirSync("reports", { recursive: true });
  fs.writeFileSync(
    "reports/banco.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report, null, 2));
}
main()
  .catch(() => {
    console.error("Não foi possível medir o banco.");
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
