import { operador, tratar } from "@/lib/http";
import { proximaInvestigacao } from "@/lib/investigador";
export const maxDuration = 45;
export async function POST(request: Request) {
  return tratar(async () => {
    operador(request);
    return proximaInvestigacao();
  });
}

// A leitura usa a mesma rodada e não aciona modelo nem altera o evento.
export async function GET() {
  return tratar(async () => {
    const { db, schema: s } = await import("@/lib/db");
    const { eq, desc } = await import("drizzle-orm");
    const [row] = await db
      .select({ investigacao: s.investigacao })
      .from(s.investigacao)
      .innerJoin(s.evento, eq(s.evento.id, s.investigacao.evento_id))
      .innerJoin(s.relogio, eq(s.relogio.rodada_id, s.evento.rodada_id))
      .orderBy(desc(s.investigacao.id))
      .limit(1);
    return row
      ? {
          pendente: row.investigacao.status === "em_andamento",
          investigacao: { ...row.investigacao, contexto: undefined },
        }
      : { vazio: true, pendente: false };
  });
}
