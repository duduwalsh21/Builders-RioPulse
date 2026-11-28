import "./env";
import { sql } from "drizzle-orm";
import { db, sqlClient, schema as s } from "@/lib/db";
import { carregarBundle } from "./bundle";
import { avancar, novoEstado, FIM_REPLAY } from "@/lib/motor/engine";
import { gerarFalhas, gerarValidacoes } from "@/lib/motor/sintetico";
import { INICIO_REPLAY } from "@/lib/motor/tempo";

async function main() {
  const { data, context, gps } = await carregarBundle();
  const state = avancar(
    novoEstado("templates"),
    gps,
    [],
    [],
    FIM_REPLAY,
    context,
  );
  const vals = gerarValidacoes(state.passagens).map((v) => ({
    ...v,
    ocorrido_em: new Date(v.ocorrido_em),
    disponivel_em: new Date(v.disponivel_em),
  }));
  const faults = gerarFalhas(gps, INICIO_REPLAY.getTime()).map((f) => ({
    ...f,
    inicio: new Date(f.inicio),
    fim: new Date(f.fim),
  }));
  await db.transaction(async (tx) => {
    // Carga idempotente: os dados de operação não são apagados.
    await tx.execute(sql`select pg_advisory_xact_lock(4832026)`);
    const batch = async <T>(
      rows: T[],
      insert: (r: T[]) => PromiseLike<unknown>,
    ) => {
      for (let i = 0; i < rows.length; i += 500)
        await insert(rows.slice(i, i + 500));
    };
    await batch(data.linhas, (r) =>
      tx.insert(s.linha).values(r).onConflictDoNothing(),
    );
    await batch(data.trajetos, (r) =>
      tx.insert(s.trajeto).values(r).onConflictDoNothing(),
    );
    await batch(data.pontos, (r) =>
      tx.insert(s.ponto).values(r).onConflictDoNothing(),
    );
    await batch(data.pontosTrajeto, (r) =>
      tx.insert(s.pontoTrajeto).values(r).onConflictDoNothing(),
    );
    await batch(data.veiculos, (r) =>
      tx.insert(s.veiculo).values(r).onConflictDoNothing(),
    );
    const [{ n }] = await tx
      .select({ n: sql<number>`count(*)::int` })
      .from(s.registroGps);
    if (n === 0)
      await batch(data.gps.registros, (r) =>
        tx.insert(s.registroGps).values(r),
      );
    else if (n !== data.gps.registros.length)
      throw new Error(
        "GPS existente difere do pacote. Use uma base vazia ou revise a carga explicitamente.",
      );
    await batch(data.tempos, (r) =>
      tx
        .insert(s.tempoTrecho)
        .values(r)
        .onConflictDoUpdate({
          target: [
            s.tempoTrecho.shape_id,
            s.tempoTrecho.de_stop,
            s.tempoTrecho.para_stop,
            s.tempoTrecho.faixa_15min,
          ],
          set: {
            mediana_s: sql`excluded.mediana_s`,
            amostras: sql`excluded.amostras`,
          },
        }),
    );
    await batch(data.intervalos.linhas, (r) =>
      tx
        .insert(s.intervaloTipico)
        .values(r)
        .onConflictDoUpdate({
          target: [
            s.intervaloTipico.stop_id,
            s.intervaloTipico.shape_id,
            s.intervaloTipico.faixa_15min,
          ],
          set: {
            mediana_s: sql`excluded.mediana_s`,
            amostras: sql`excluded.amostras`,
          },
        }),
    );
    await batch(vals, (r) =>
      tx.insert(s.validacaoSintetica).values(r).onConflictDoNothing(),
    );
    await batch(faults, (r) =>
      tx.insert(s.falhaSintetica).values(r).onConflictDoNothing(),
    );
  });
  console.log(
    JSON.stringify({
      validacoes_sinteticas: vals.length,
      cenarios_de_falha: faults.length,
      gps: gps.length,
    }),
  );
}
main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : "Falha na carga");
    process.exitCode = 1;
  })
  .finally(() => sqlClient.end());
