import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";
import { databaseConnection } from "./lib/db/connection";

loadEnvConfig(process.cwd(), true);

export default defineConfig({
  schema: "./lib/db/schema.ts",
  out: "./lib/db/migrations",
  dialect: "postgresql",
  dbCredentials: databaseConnection(
    process.env.DATABASE_MIGRATION_URL || process.env.DATABASE_URL || "",
  ),
  strict: true,
  verbose: true,
});
