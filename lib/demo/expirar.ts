import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { REGRA_CENARIO } from "./cenarios";
// Executado dentro da mesma transação do relógio; SQL não consome IA.
export async function expirarCenarios(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  rodada: string,
  agora: number,
) {
  await tx
    .update(s.evento)
    .set({
      resolvido_em: sql`to_timestamp((evidencia->>'fim_em')::double precision / 1000)`,
      status: sql`case when status in ('publicado','rejeitado','encerrado_sem_aviso') then status else 'expirado'::evento_status end`,
    })
    .where(
      and(
        eq(s.evento.rodada_id, rodada),
        eq(s.evento.regra, REGRA_CENARIO),
        isNull(s.evento.resolvido_em),
        sql`(evidencia->>'fim_em')::double precision <= ${agora}`,
      ),
    );
  await tx
    .update(s.aviso)
    .set({ status: "expirado", valido_ate: new Date(agora) })
    .where(
      sql`${s.aviso.evento_id} in (select id from evento where rodada_id=${rodada} and regra=${REGRA_CENARIO} and resolvido_em is not null) and ${s.aviso.status}='ativo'`,
    );
}
