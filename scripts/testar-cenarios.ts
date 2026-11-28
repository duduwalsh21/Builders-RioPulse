import "./env";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { eq, inArray } from "drizzle-orm";
import { db, schema as s, sqlClient } from "@/lib/db";
import { acionarCenario } from "@/lib/demo/cenarios-db";
import { expirarCenarios } from "@/lib/demo/expirar";
import { estadoPublico } from "@/lib/motor/repository";
import { decidir } from "@/lib/operacao";
import { HttpError } from "@/lib/http";
import {
  CENARIOS_DEMO,
  PONTO_CENARIOS,
  type EvidenciaCenario,
} from "@/lib/demo/cenarios";

async function main() {
  if (
    !["localhost", "127.0.0.1"].includes(
      new URL(process.env.DATABASE_URL!).hostname,
    )
  )
    throw Error("Use a base local de demonstração.");
  const before = await estadoPublico(PONTO_CENARIOS);
  assert.ok(before.relogio.pausado, "Pause a demo para comparar previsões.");
  assert.equal(
    before.cenarios_demo.length,
    0,
    "Este teste precisa de uma rodada sem cenários manuais.",
  );
  const ids: number[] = [];
  try {
    for (const c of CENARIOS_DEMO) {
      const results = await Promise.all([
        acionarCenario(c.id, "ativar"),
        acionarCenario(c.id, "ativar"),
      ]);
      ids.push(results[0].evento.id);
      assert.equal(results[0].evento.id, results[1].evento.id);
      assert.equal(results.filter((r) => !r.ja_existia).length, 1);
    }
    const after = await estadoPublico(PONTO_CENARIOS);
    assert.equal(after.cenarios_demo.length, 3);
    assert.equal(
      after.avisos.length,
      before.avisos.length,
      "Ativar cenário não publica.",
    );
    assert.equal(after.indicadores.passagens, before.indicadores.passagens);
    assert.equal(
      after.indicadores.validacoes_sinteticas_15min,
      before.indicadores.validacoes_sinteticas_15min,
    );
    for (const p of after.chegadas) {
      const original = before.chegadas.find(
        (b) => b.id_veiculo === p.id_veiculo && b.shape_id === p.shape_id,
      )!;
      assert.equal(p.chegada_sem_cenario, original.chegada_prevista);
      assert.equal(
        p.chegada_prevista - original.chegada_prevista,
        p.atraso_simulado_min * 60000,
      );
    }
    assert.ok(after.chegadas.some((p) => p.atraso_simulado_min === 18));
    const accident = after.cenarios_demo.find((e) => e.id === ids[0])!;
    await assert.rejects(
      () =>
        decidir(accident.id, {
          acao: "aceitou",
          publicar: true,
          texto: "Acidente confirmado",
          pontos: [PONTO_CENARIOS],
        }),
      (e) => e instanceof HttpError && e.status === 400,
    );
    // A publicação a seguir é uma fixture de decisão humana, removida ao encerrar o teste.
    await decidir(accident.id, {
      acao: "aceitou",
      publicar: true,
      texto: (accident.evidencia as EvidenciaCenario).texto_aviso,
      pontos: [PONTO_CENARIOS],
    });
    assert.ok(
      (await estadoPublico(PONTO_CENARIOS)).avisos.some((a) =>
        a.texto.startsWith("Simulação:"),
      ),
    );
    const end = Math.max(...after.impactos_demo.map((i) => i.fim_em));
    const rollback = new Error("ROLLBACK_DO_TESTE");
    await assert.rejects(
      () =>
        db.transaction(async (tx) => {
          await expirarCenarios(tx, before.relogio.rodada, end);
          const events = await tx
            .select()
            .from(s.evento)
            .where(inArray(s.evento.id, ids));
          assert.ok(events.every((e) => e.resolvido_em));
          const [notice] = await tx
            .select()
            .from(s.aviso)
            .where(eq(s.aviso.evento_id, accident.id));
          assert.equal(notice.status, "expirado");
          throw rollback;
        }),
      (e) => e === rollback,
    );
    await acionarCenario("pane", "encerrar");
    const ended = await estadoPublico(PONTO_CENARIOS);
    assert.ok(ended.chegadas.every((p) => p.atraso_simulado_min <= 12));
    await fs.writeFile(
      "reports/cenarios-demo.json",
      JSON.stringify(
        {
          ok: true,
          horario: before.relogio.agora,
          testes: [
            "3 cenários com ativação concorrente idempotente",
            "nenhuma publicação automática",
            "GPS e embarques preservados",
            "atraso calculado por veículo",
            "aviso fictício não pode esconder simulação",
            "decisão humana de teste",
            "expiração de cenários e avisos",
            "encerramento remove impacto",
          ],
          chamadas_ia: 0,
        },
        null,
        2,
      ),
    );
    console.log(
      "Cenários e decisões verificados; fixtures removidas, nenhuma chamada de IA.",
    );
  } finally {
    for (const id of ids) {
      const notices = await db
        .select()
        .from(s.aviso)
        .where(eq(s.aviso.evento_id, id));
      for (const notice of notices)
        await db
          .delete(s.avisoPonto)
          .where(eq(s.avisoPonto.aviso_id, notice.id));
      await db.delete(s.aviso).where(eq(s.aviso.evento_id, id));
      await db.delete(s.decisao).where(eq(s.decisao.evento_id, id));
      await db.delete(s.evento).where(eq(s.evento.id, id));
    }
  }
}
main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
