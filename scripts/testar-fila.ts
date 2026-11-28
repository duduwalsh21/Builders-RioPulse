import "./env";
import assert from "node:assert/strict";
import { and, eq } from "drizzle-orm";
import { db, schema as s, sqlClient } from "@/lib/db";
import { proximaInvestigacao } from "@/lib/investigador";
import { chamarIA } from "@/lib/agentes/ia";
async function main() {
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(process.env.DATABASE_URL!).hostname,
    )
  )
    throw new Error("Teste permitido somente em banco local.");
  const [event] = await db
    .select()
    .from(s.evento)
    .where(and(eq(s.evento.status, "novo"), eq(s.evento.elegivel_ia, true)))
    .limit(1);
  assert(event);
  let calls = 0;
  const fake: typeof chamarIA = async (schema, _system, prompt) => {
    calls++;
    const [persisted] = await db
      .select()
      .from(s.investigacao)
      .where(eq(s.investigacao.evento_id, event.id));
    assert.equal(
      (persisted.passos as unknown[]).length,
      calls,
      "Ferramenta anterior deve estar salva antes da IA",
    );
    assert.equal(persisted.cursor, calls);
    if (calls === 1)
      await assert.rejects(
        () => proximaInvestigacao(event.id, fake),
        /investigação está avançando/,
      );
    const p = prompt as {
      veiculos_permitidos: string[];
      pontos_permitidos: string[];
    };
    return {
      output: schema.parse(
        calls < 3
          ? {
              acao: "consultar",
              ferramenta: calls === 1 ? "posicoes_linha" : "qualidade_gps",
              veiculo: p.veiculos_permitidos[0] ?? null,
              ponto: null,
              real: "incerto",
              gravidade: "baixa",
              confianca: 0.2,
              resumo: "Avaliação provisória no teste.",
              evidencias: ["1 consulta solicitada"],
              recomendacao: "nao_avisar",
              texto_aviso: "",
              pontos: [],
              alternativa: null,
              reavaliar_em_min: 5,
            }
          : {
              acao: "concluir",
              ferramenta: null,
              veiculo: null,
              ponto: null,
              ...{
                real: "incerto",
                gravidade: "baixa",
                confianca: 0.2,
                resumo: "Teste determinístico da fila, sem publicação.",
                evidencias: ["3 ferramentas consultadas no teste controlado."],
                recomendacao: "nao_avisar",
                texto_aviso: "",
                pontos: [],
                alternativa: null,
                reavaliar_em_min: 5,
              },
            },
      ),
      consumo: [],
      erro: null,
    };
  };
  let r = await proximaInvestigacao(event.id, fake);
  assert.equal(r.pendente, true);
  r = await proximaInvestigacao(event.id, fake);
  assert.equal(r.pendente, true);
  r = await proximaInvestigacao(event.id, fake);
  assert.equal(r.pendente, false);
  assert.equal(r.investigacao?.status, "concluida");
  await proximaInvestigacao(event.id, fake);
  assert.equal(calls, 3, "Evento concluído não chama IA novamente");
  const [next] = await db
    .select()
    .from(s.evento)
    .where(and(eq(s.evento.status, "novo"), eq(s.evento.elegivel_ia, true)))
    .limit(1);
  assert(next);
  const unavailable: typeof chamarIA = async () => ({
    output: null,
    consumo: [],
    erro: "Cota indisponível no teste",
  });
  const manual = await proximaInvestigacao(next.id, unavailable);
  assert.equal(manual.investigacao?.status, "incompleta");
  const [e] = await db.select().from(s.evento).where(eq(s.evento.id, next.id));
  assert.equal(e.status, "aguardando_operador");
  // Remove apenas as duas investigações e estados artificiais criados por este teste.
  for (const id of [event.id, next.id]) {
    await db.delete(s.investigacao).where(eq(s.investigacao.evento_id, id));
    await db
      .update(s.evento)
      .set({ status: "novo" })
      .where(eq(s.evento.id, id));
  }
  console.log(
    "Fila: exclusão concorrente, três retomadas, persistência antes de IA, unicidade e falta de cota verificadas sem chamada externa.",
  );
}
main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : "Falha");
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
