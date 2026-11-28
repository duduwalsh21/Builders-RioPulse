import { z } from "zod";
import { operador, tratar } from "@/lib/http";
import { acionarCenario } from "@/lib/demo/cenarios-db";
export async function POST(request: Request) {
  return tratar(async () => {
    operador(request);
    const input = z
      .object({
        cenario: z.enum(["acidente", "transito", "pane"]),
        acao: z.enum(["ativar", "encerrar"]),
      })
      .parse(await request.json());
    return acionarCenario(input.cenario, input.acao);
  });
}
