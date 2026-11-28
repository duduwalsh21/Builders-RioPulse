import { z } from "zod";
import { tratar, operador } from "@/lib/http";
import { controlarRelogio, estadoPublico } from "@/lib/motor/repository";
const input = z
  .object({
    acao: z.enum(["iniciar", "pausar", "velocidade", "reiniciar"]),
    velocidade: z.number().int().min(1).max(30).optional(),
    cenario: z.enum(["real", "falhas_sinteticas"]).optional(),
  })
  .refine((v) => v.acao !== "velocidade" || v.velocidade !== undefined);
export async function GET(request: Request) {
  void request.url;
  return tratar(async () => (await estadoPublico()).relogio);
}
export async function POST(request: Request) {
  return tratar(async () => {
    operador(request);
    const p = input.parse(await request.json());
    const r = await controlarRelogio(p.acao, p.velocidade, p.cenario);
    return { ok: true, rodada: r.rodada_id };
  });
}
