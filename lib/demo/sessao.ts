import { createHmac, timingSafeEqual } from "node:crypto";
import { PERFIS_DEMO, type PapelDemo, type PerfilDemo } from "./perfis";
export const COOKIE_DEMO = "rio-pulse-demo";
export const loginDemoAtivo = () => process.env.DEMO_LOGIN === "true";
const assinar = (payload: string, key: string) =>
  createHmac("sha256", key).update(payload).digest("base64url");
export function criarSessao(
  papel: PapelDemo,
  key = process.env.OPERATOR_TOKEN,
  now = Date.now(),
) {
  if (!key) throw new Error("SESSAO_DEMO_SEM_CHAVE");
  const payload = Buffer.from(
    JSON.stringify({ papel, exp: now + 8 * 3600000 }),
  ).toString("base64url");
  return `${payload}.${assinar(payload, key)}`;
}
export function verificarSessao(
  value: string | undefined,
  key = process.env.OPERATOR_TOKEN,
  now = Date.now(),
): PerfilDemo | null {
  if (!value || !key || value.length > 1000) return null;
  try {
    const [payload, signature, extra] = value.split(".");
    if (!payload || !signature || extra) return null;
    const a = Buffer.from(signature),
      b = Buffer.from(assinar(payload, key));
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (
      !["passageiro", "prefeitura"].includes(data.papel) ||
      typeof data.exp !== "number" ||
      data.exp <= now
    )
      return null;
    const papel = data.papel as PapelDemo,
      p = PERFIS_DEMO[papel];
    return { papel, nome: p.nome, email: p.email };
  } catch {
    return null;
  }
}
export function sessaoDoRequest(request: Request) {
  if (!loginDemoAtivo()) return null;
  const value = request.headers
    .get("cookie")
    ?.split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith(`${COOKIE_DEMO}=`))
    ?.slice(COOKIE_DEMO.length + 1);
  return verificarSessao(value);
}
