import fs from "node:fs";
import path from "node:path";
const source = path.resolve(
  process.argv[2] ?? "../builders-day-rio/mobilidade",
);
const files = [
  "referencias/gtfs_schedule.zip",
  ...["07", "14"].map(
    (day) => `historico/chegadas-observadas-2026-11-${day}.csv.gz`,
  ),
  ...["629", "557", "483", "867", "863"].flatMap((line) =>
    ["gps.jsonl.gz", "pedidos-de-previsao.csv", "chegadas-observadas.csv"].map(
      (file) => `exemplos/linha-${line}/${file}`,
    ),
  ),
];
for (const file of files) {
  if (!fs.existsSync(path.join(source, file)))
    throw Error(`Arquivo ausente em ${source}: ${file}`);
}
for (const file of files) {
  const destination = path.join("data", file);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join(source, file), destination);
}
console.log(
  `${files.length} arquivos copiados. O gabarito de 21/11 dos exemplos é usado somente na avaliação.`,
);
