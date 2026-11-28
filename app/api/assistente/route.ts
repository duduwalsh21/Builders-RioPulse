import { assistir, pedidoAssistente } from "@/lib/assistente";
import { mesmaOrigem, tratar } from "@/lib/http";
export const maxDuration = 60;
export async function POST(request: Request) {
  return tratar(async () => {
    mesmaOrigem(request);
    return assistir(pedidoAssistente.parse(await request.json()));
  });
}
