import { generateText, Output } from "ai";
import { createGroq } from "@ai-sdk/groq";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";

export const limite = (name: string, fallback: number, max: number) =>
  Math.max(1, Math.min(max, Math.floor(Number(process.env[name]) || fallback)));
function provedores() {
  if (process.env.LLM_FREE_TIER_CONFIRMED !== "true") return [];
  return [
    [process.env.LLM_PROVIDER || "groq", process.env.LLM_MODEL],
    [
      process.env.LLM_FALLBACK_PROVIDER || "google",
      process.env.LLM_FALLBACK_MODEL,
    ],
  ].flatMap(([p, m]) => {
    if (!m) return [];
    if (p === "groq" && process.env.GROQ_API_KEY)
      return [
        {
          nome: `groq/${m}`,
          model: createGroq({ apiKey: process.env.GROQ_API_KEY })(m),
        },
      ];
    if (p === "google" && process.env.GOOGLE_GENERATIVE_AI_API_KEY)
      return [
        {
          nome: `google/${m}`,
          model: createGoogleGenerativeAI({
            apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
          })(m),
        },
      ];
    return [];
  });
}
export const iaConfigurada = () => provedores().length > 0;
export type Consumo = {
  modelo: string;
  ok: boolean;
  entrada: number;
  saida: number;
  erro?: string;
  tipo_erro?: string;
  status_http?: number;
  detalhe_tecnico?: string;
};
/** Reserva antes da rede. Timeout/crash mantém reserva conservadora. Não faz retry invisível. */
export async function chamarIA<T>(
  schema: z.ZodType<T>,
  system: string,
  prompt: unknown,
  maxAttempts = 2,
): Promise<{ output: T | null; consumo: Consumo[]; erro: string | null }> {
  const consumo: Consumo[] = [],
    text = JSON.stringify(prompt);
  const maxOutput = limite("IA_MAX_TOKENS_SAIDA", 1000, 1600);
  const reserve = Math.ceil((text.length + system.length) / 2) + maxOutput;
  for (const provider of provedores().slice(0, maxAttempts)) {
    const dia = new Date().toISOString().slice(0, 10);
    const allowed = await db.transaction(async (tx) => {
      await tx.insert(s.consumoIa).values({ dia }).onConflictDoNothing();
      const [budget] = await tx
        .select()
        .from(s.consumoIa)
        .where(eq(s.consumoIa.dia, dia))
        .for("update");
      if (
        budget.chamadas >= limite("IA_MAX_CHAMADAS_DIA", 60, 80) ||
        budget.tokens + reserve > limite("IA_MAX_TOKENS_DIA", 100000, 150000)
      )
        return false;
      await tx
        .update(s.consumoIa)
        .set({
          chamadas: sql`${s.consumoIa.chamadas}+1`,
          tokens: sql`${s.consumoIa.tokens}+${reserve}`,
        })
        .where(eq(s.consumoIa.dia, dia));
      return true;
    });
    if (!allowed)
      return {
        output: null,
        consumo,
        erro: "Cota diária da demonstração atingida.",
      };
    try {
      const result = await generateText({
        model: provider.model,
        output: Output.object({ schema }),
        system,
        prompt: text,
        maxOutputTokens: maxOutput,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(11000),
        ...(provider.nome.startsWith("groq/openai/gpt-oss")
          ? {
              providerOptions: {
                groq: { reasoningEffort: "low", strictJsonSchema: true },
              },
            }
          : {}),
      });
      const entrada = result.usage.inputTokens || 0,
        saida = result.usage.outputTokens || 0;
      await db
        .update(s.consumoIa)
        .set({
          tokens: sql`greatest(0,${s.consumoIa.tokens}-${reserve}+${entrada + saida})`,
        })
        .where(eq(s.consumoIa.dia, dia));
      const output = schema.parse(result.output);
      consumo.push({ modelo: provider.nome, ok: true, entrada, saida });
      return { output, consumo, erro: null };
    } catch (e) {
      const failure = e as {
        name?: string;
        message?: string;
        statusCode?: number;
        cause?: { name?: string };
      };
      consumo.push({
        modelo: provider.nome,
        ok: false,
        entrada: 0,
        saida: 0,
        erro: "Provedor sem cota, indisponível ou saída inválida; tokens desconhecidos reservados no orçamento.",
        tipo_erro: [failure.name, failure.cause?.name]
          .filter(Boolean)
          .join(" / "),
        status_http: failure.statusCode,
        detalhe_tecnico: failure.message
          ?.slice(0, 900)
          .replace(/gsk_[A-Za-z0-9]+/g, "[redigido]"),
      });
    }
  }
  return {
    output: null,
    consumo,
    erro: consumo.length
      ? "IA indisponível ou sem cota. Continue pela avaliação manual."
      : "Configure chave, modelo e confirmação de plano gratuito.",
  };
}
