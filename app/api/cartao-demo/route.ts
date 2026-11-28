import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/lib/db";
import { tratar, passageiroDemo } from "@/lib/http";
import { tick } from "@/lib/motor/repository";
import { CARTAO_EDUARDO } from "@/lib/motor/sintetico";
export async function GET(request: Request) {
  void request.url;
  return tratar(async () => {
    const { state } = await tick();
    const [card] = await db
      .select()
      .from(s.cartaoDemo)
      .where(eq(s.cartaoDemo.id, CARTAO_EDUARDO));
    return {
      nome: "Eduardo",
      origem: "sintetica",
      consentido: !!card?.consentido_em,
      cartao: "DEMO ••• 483",
      linha: "483",
      ponto: "Botafogo de Futebol e Regatas",
      ultima_validacao: card?.consentido_em
        ? (state.validacoes
            .filter((v) => v.cartao === CARTAO_EDUARDO)
            .map((v) => ({
              ocorrido_em: v.ocorrido_em,
              linha: v.servico,
              veiculo: v.id_veiculo,
              ponto: v.stop_id,
            }))
            .at(-1) ?? null)
        : null,
    };
  });
}
export async function POST(request: Request) {
  return tratar(async () => {
    passageiroDemo(request);
    const { consentir } = z
      .object({ consentir: z.boolean() })
      .parse(await request.json());
    await db
      .update(s.cartaoDemo)
      .set({ consentido_em: consentir ? new Date() : null })
      .where(eq(s.cartaoDemo.id, CARTAO_EDUARDO));
    return { ok: true, consentido: consentir };
  });
}
