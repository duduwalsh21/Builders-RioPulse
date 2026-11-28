import fs from "node:fs";
import { randomBytes } from "node:crypto";
const file = ".env.local",
  text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
if (/^OPERATOR_TOKEN=\S+/m.test(text))
  console.log("OPERATOR_TOKEN já está configurado; preservado.");
else {
  const next =
    text.replace(/^OPERATOR_TOKEN=.*\r?\n?/m, "").trimEnd() +
    `\nOPERATOR_TOKEN=${randomBytes(24).toString("hex")}\n`;
  fs.writeFileSync(file, next, { mode: 0o600 });
  console.log(
    "Senha de operação gerada em .env.local. Consulte OPERATOR_TOKEN no editor para usar a tela.",
  );
}
