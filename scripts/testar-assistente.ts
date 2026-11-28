import "./env";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { assistir } from "@/lib/assistente";
import { sqlClient } from "@/lib/db";
async function main() {
  const report = [];
  for (const mensagem of [
    "quero ir pra Copacabana",
    "como chego no Maracanã?",
  ]) {
    const start = Date.now();
    const response = await assistir({ mensagem, ponto: "2020O00082C0" });
    assert(response.texto);
    assert(
      response.cartoes.length,
      "Esperadas opções calculadas a partir do GTFS",
    );
    assert(response.cartoes.every((c) => c.trechos.length <= 2));
    assert.equal(response.proposta_lembrete, null);
    report.push({
      pergunta: mensagem,
      duracao_ms: Date.now() - start,
      ...response,
    });
    console.log(
      JSON.stringify(
        {
          pergunta: mensagem,
          resposta: response.texto,
          destino: response.destino,
          total_cartoes: response.cartoes.length,
          cartoes: response.cartoes,
          chamadas_ia: response.chamadas_ia,
          consumo: response.consumo,
        },
        null,
        2,
      ),
    );
  }
  await fs.writeFile(
    "reports/teste-assistente.json",
    JSON.stringify(report, null, 2),
  );
}
main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : "Falha no teste");
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
