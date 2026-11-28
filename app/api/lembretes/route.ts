import { z } from "zod";
import { confirmarLembrete, lembretesDoUsuario } from "@/lib/lembretes";
import { mesmaOrigem, tratar } from "@/lib/http";
export async function POST(request: Request) {
  return tratar(async () => {
    mesmaOrigem(request);
    const { proposta_id } = z
      .object({ proposta_id: z.uuid() })
      .parse(await request.json());
    return confirmarLembrete(proposta_id);
  });
}
export async function GET() {
  return tratar(lembretesDoUsuario);
}
