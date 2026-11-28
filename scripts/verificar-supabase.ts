import "./env";
import fs from "node:fs";
import { sqlClient } from "@/lib/db";

async function main() {
  const url = new URL(process.env.DATABASE_URL!);
  if (
    !url.hostname.endsWith(".pooler.supabase.com") ||
    url.searchParams.get("sslmode") !== "verify-full"
  ) {
    throw new Error("Use o pooler Supabase com sslmode=verify-full.");
  }

  const report = await sqlClient.begin("read only", async (tx) => {
    const [size] = await tx`
      select pg_database_size(current_database())::bigint as bytes
    `;
    const [counts] = await tx`
      select
        (select count(*)::int from public.linha) as linhas,
        (select count(*)::int from public.ponto) as pontos_demo,
        (select count(*)::int from public.registro_gps) as registros_gps,
        (select count(*)::int from public.validacao_sintetica) as embarques_sinteticos,
        (select count(*)::int from public.gtfs_ponto) as pontos_municipais,
        (select count(*)::int from public.gtfs_padrao) as padroes_gtfs,
        (select count(*)::int from public.gtfs_calendario) as calendarios_gtfs,
        (select count(*)::int from public.relogio where id = 1) as relogio,
        (select count(*)::int from public.cartao_demo) as cartoes_demo,
        (select count(*)::int from drizzle.__drizzle_migrations) as migrations
    `;
    const tables = await tx<{ tabela: string; rls: boolean }[]>`
      select c.relname as tabela, c.relrowsecurity as rls
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p')
      order by c.relname
    `;
    const journal = JSON.parse(
      fs.readFileSync("lib/db/migrations/meta/_journal.json", "utf8"),
    ) as { entries: unknown[] };
    const withoutRls = tables.filter((table) => !table.rls);
    if (
      Object.values(counts).some((count) => Number(count) === 0) ||
      Number(counts.migrations) !== journal.entries.length ||
      withoutRls.length > 0
    ) {
      throw new Error("Carga, migrations ou proteção das tabelas incompletas.");
    }
    return {
      verificado_em: new Date().toISOString(),
      projeto: process.env.SUPABASE_PROJECT_REF,
      conexao: "Supabase Transaction Pooler com validação TLS",
      bytes: Number(size.bytes),
      mib: Number((Number(size.bytes) / 1048576).toFixed(2)),
      contagens: counts,
      tabelas_publicas: tables.length,
      todas_com_rls: withoutRls.length === 0,
      somente_leitura: true,
    };
  });
  fs.mkdirSync("reports", { recursive: true });
  fs.writeFileSync(
    "reports/supabase.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report, null, 2));
}

main()
  .catch(() => {
    console.error(
      "Verificação do Supabase falhou. Confira conexão TLS, migrations, carga GPS/GTFS e RLS; nenhum dado foi alterado.",
    );
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
