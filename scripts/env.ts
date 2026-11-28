// Carrega .env.local / .env como o Next faz. Importe antes de qualquer módulo que leia process.env.
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd(), true);
