import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const [script = "db:verificar", ...args] = process.argv.slice(2);
const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
if (!Object.hasOwn(scripts, script) || script === "supabase") {
  console.error(
    "Informe um script do package.json, por exemplo: npm run supabase -- dev --port 3001",
  );
  process.exit(1);
}

let remote;
try {
  remote = parseEnv(readFileSync(".env.supabase.local", "utf8"));
  const url = new URL(remote.DATABASE_URL);
  if (!url.hostname.endsWith(".pooler.supabase.com") || !url.password) {
    throw new Error("Conexão inválida");
  }
} catch {
  console.error(
    "Configure DATABASE_URL em .env.supabase.local conforme docs/SUPABASE.md.",
  );
  process.exit(1);
}

console.log(
  `Executando ${script} no Supabase; .env.local permanece preservado.`,
);
const child = spawn("npm", ["run", script, "--", ...args], {
  env: { ...process.env, ...remote, DEMO_LOCAL: "false" },
  stdio: "inherit",
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
child.on("error", () => {
  console.error("Não foi possível iniciar o comando npm.");
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal === "SIGINT" ? 130 : 1);
});
