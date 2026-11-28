import { z } from "zod";
import { operador, tratar } from "@/lib/http";
import { decidir } from "@/lib/operacao";
const body = z.object({
  acao: z.enum(["aceitou", "ajustou", "rejeitou"]),
  publicar: z.boolean(),
  texto: z.string().trim().max(160).default(""),
  pontos: z.array(z.string().max(60)).max(8).default([]),
});
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return tratar(async () => {
    operador(request);
    return decidir(
      z.coerce
        .number()
        .int()
        .positive()
        .parse((await params).id),
      body.parse(await request.json()),
    );
  });
}
