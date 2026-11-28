import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { databaseConnection } from "./connection";

const url = process.env.DATABASE_URL;
if (!url)
  throw new Error(
    "DATABASE_URL não definida. Copie .env.example para .env.local.",
  );

// prepare: false porque o pooler de transação do Supabase não aceita prepared statements.
// Em dev, reaproveita a conexão entre hot reloads do Next.
const connection = databaseConnection(url);
const globalParaDb = globalThis as unknown as { sqlClient?: postgres.Sql };
export const sqlClient =
  globalParaDb.sqlClient ??
  postgres(connection.url, {
    ssl: connection.ssl,
    prepare: false,
    max: 3,
    idle_timeout: 20,
    connect_timeout: 10,
  });
if (process.env.NODE_ENV !== "production") globalParaDb.sqlClient = sqlClient;

export const db = drizzle(sqlClient, { schema });
export { schema };
