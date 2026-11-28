import { SUPABASE_CA_CERT } from "./supabase-ca";

// Postgres.js e o driver do Drizzle recebem a mesma configuração TLS.
export function databaseConnection(url: string) {
  if (!url) return { url };
  const parsed = new URL(url);
  const supabase =
    parsed.hostname.endsWith(".pooler.supabase.com") ||
    parsed.hostname.endsWith(".supabase.co");
  if (!supabase) return { url };

  // No driver pg, parâmetros SSL na URL substituem o objeto ssl (e sua CA).
  for (const key of ["ssl", "sslmode", "sslrootcert", "sslcert", "sslkey"]) {
    parsed.searchParams.delete(key);
  }
  return {
    url: parsed.toString(),
    ssl: { ca: SUPABASE_CA_CERT, rejectUnauthorized: true },
  };
}
