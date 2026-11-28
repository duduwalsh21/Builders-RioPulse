import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { parse } from "csv-parse/sync";
import { carregarBundle } from "./bundle";
import { avancar, novoEstado, FIM_REPLAY } from "@/lib/motor/engine";
import { preverVeiculo } from "@/lib/motor/previsao";
import { gerarFalhas, gerarValidacoes } from "@/lib/motor/sintetico";
import { INICIO_REPLAY } from "@/lib/motor/tempo";

async function main() {
  const { context, gps } = await carregarBundle();
  const folder = path.resolve("reports/previsoes");
  fs.mkdirSync(folder, { recursive: true });
  type Pedido = { feita_em: string; id_veiculo: string; stop_id: string };
  const inputs = new Map<string, Pedido[]>();
  for (const line of ["629", "557", "483", "867", "863"])
    inputs.set(
      line,
      parse(
        fs.readFileSync(`data/exemplos/linha-${line}/pedidos-de-previsao.csv`),
        { columns: true, bom: true },
      ),
    );
  const times = [
    ...new Set(
      [...inputs.values()].flatMap((rows) =>
        rows.map((r) => Date.parse(r.feita_em)),
      ),
    ),
  ].sort((a, b) => a - b);
  const predicted = new Map<string, string>();
  const state = novoEstado("avaliacao-real");
  for (const T of times) {
    avancar(state, gps, [], [], T, context);
    for (const rows of inputs.values())
      for (const r of rows)
        if (Date.parse(r.feita_em) === T) {
          const p = preverVeiculo(
            state.veiculos[r.id_veiculo],
            r.stop_id,
            T,
            context,
          );
          predicted.set(
            `${r.feita_em}|${r.id_veiculo}|${r.stop_id}`,
            p ? new Date(p.chegada_prevista).toISOString() : "",
          );
        }
  }
  function python(args: string[]) {
    const r = spawnSync("python3", args, { encoding: "utf8" });
    if (r.status !== 0) throw Error(r.stderr || r.stdout);
    return r.stdout;
  }
  const scores = [];
  for (const [line, rows] of inputs) {
    const input = `data/exemplos/linha-${line}`,
      out = `${folder}/linha-${line}.csv`,
      base = `${folder}/baseline-${line}.csv`;
    fs.writeFileSync(
      out,
      "feita_em,id_veiculo,stop_id,chegada_prevista\n" +
        rows
          .map(
            (r) =>
              `${r.feita_em},${r.id_veiculo},${r.stop_id},${predicted.get(`${r.feita_em}|${r.id_veiculo}|${r.stop_id}`) ?? ""}`,
          )
          .join("\n") +
        "\n",
    );
    python([
      "tools/organizadores/baseline_previsao.py",
      "--gps",
      `${input}/gps.jsonl.gz`,
      "--gtfs",
      "data/referencias/gtfs_schedule.zip",
      "--pedidos",
      `${input}/pedidos-de-previsao.csv`,
      "--saida",
      base,
    ]);
    const args = [
      "--pedidos",
      `${input}/pedidos-de-previsao.csv`,
      "--chegadas",
      `${input}/chegadas-observadas.csv`,
    ];
    const report = python([
      "tools/organizadores/avaliar_previsao.py",
      "--previsoes",
      out,
      ...args,
    ]);
    const baseline = python([
      "tools/organizadores/avaliar_previsao.py",
      "--previsoes",
      base,
      ...args,
    ]);
    const score = (s: string) =>
      Number(s.match(/NOTA\. Dentro de 2 minutos: ([\d.]+)%/)?.[1]);
    scores.push({
      linha: line,
      motor_percentual: score(report),
      baseline_percentual: score(baseline),
      relatorio: report,
    });
    console.log(
      `Linha ${line}: motor ${score(report)}% / baseline ${score(baseline)}%`,
    );
  }
  avancar(state, gps, [], [], FIM_REPLAY, context);
  const validations = gerarValidacoes(state.passagens),
    faults = gerarFalhas(gps, INICIO_REPLAY.getTime());
  const synthetic = novoEstado("avaliacao-sintetica", "falhas_sinteticas");
  avancar(synthetic, gps, validations, faults, FIM_REPLAY, context);
  const summary = (s: typeof state) => {
    const events = Object.values(s.eventos);
    return {
      passagens: s.passagens.length,
      eventos: events.length,
      elegiveis_ia: events.filter((e) => e.elegivel_ia).length,
      por_tipo: Object.fromEntries(
        [...new Set(events.map((e) => e.tipo))].map((t) => [
          t,
          events.filter((e) => e.tipo === t).length,
        ]),
      ),
      botafogo_483: events.filter(
        (e) => e.stop_id === "2020O00082C0" && e.shape_id === "ca49",
      ),
      falhas_com_validacoes: events.filter((e) =>
        e.tipo.includes("validacoes"),
      ),
    };
  };
  const replay = {
    real: summary(state),
    sintetico: summary(synthetic),
    validacoes_sinteticas: validations.length,
    falhas: faults,
    nota: "Elegível não significa chamado: investigação requer operador e orçamento diário. Nenhuma IA foi chamada nesta avaliação.",
  };
  fs.writeFileSync(
    "reports/avaliacao.json",
    JSON.stringify(
      {
        metodo:
          "historico de 07 e 14/11, GPS causal de 21/11; sem validações sintéticas na previsão",
        scores,
      },
      null,
      2,
    ) + "\n",
  );
  fs.writeFileSync(
    "reports/replay.json",
    JSON.stringify(replay, null, 2) + "\n",
  );
  console.log(JSON.stringify(replay, null, 2));
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
