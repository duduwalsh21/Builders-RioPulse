import { timingSafeEqual } from "node:crypto";
import { ZodError } from "zod";
import { unstable_rethrow } from "next/navigation";
import { demonstracaoLocal } from "./acesso";
import { loginDemoAtivo, sessaoDoRequest } from "./demo/sessao";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function operador(request: Request) {
  const perfil = sessaoDoRequest(request);
  if (perfil) {
    mesmaOrigem(request);
    if (perfil.papel === "prefeitura") return;
    throw new HttpError(
      403,
      "Entre com o perfil Prefeitura para alterar a operação.",
    );
  }
  if (!loginDemoAtivo() && demonstracaoLocal(request)) return;
  const expected = process.env.OPERATOR_TOKEN;
  if (!expected)
    throw new HttpError(
      503,
      "O acesso do apresentador ainda não foi configurado neste ambiente.",
    );
  const supplied =
    request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  const a = Buffer.from(supplied),
    b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b))
    throw new HttpError(401, "Senha da operação inválida.");
}
export function passageiroDemo(request: Request) {
  if (sessaoDoRequest(request)) {
    mesmaOrigem(request);
    return;
  }
  operador(request);
}
export function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
export async function tratar(fn: () => Promise<unknown>) {
  try {
    return json(await fn());
  } catch (e) {
    // Preserve o controle de renderização dinâmica do Next durante o build.
    unstable_rethrow(e);
    if (e instanceof HttpError) return json({ erro: e.message }, e.status);
    if (e instanceof SyntaxError)
      return json({ erro: "Corpo JSON inválido." }, 400);
    if (e instanceof ZodError)
      return json(
        {
          erro: "Confira os campos enviados.",
          campos: e.issues.map((i) => i.path.join(".")),
        },
        400,
      );
    const code = (e as { code?: string })?.code;
    if (code === "55P03")
      return json(
        { erro: "Replay em atualização. Tente novamente em instantes." },
        409,
      );
    const message = e instanceof Error ? e.message : "";
    const known: Record<string, string> = {
      BASE_VAZIA: "Carregue os dados antes de iniciar a demo.",
      RELOGIO_AUSENTE: "Execute o seed para criar o relógio.",
      EVENTO_AUSENTE: "O evento não existe nesta rodada.",
    };
    if (known[message])
      return json(
        { erro: known[message] },
        message === "EVENTO_AUSENTE" ? 404 : 503,
      );
    console.error("Falha na API", { code: code ?? "desconhecido" });
    return json(
      {
        erro: "Não foi possível concluir a operação. Verifique a conexão com o banco.",
      },
      503,
    );
  }
}

export function mesmaOrigem(request: Request) {
  const origin = request.headers.get("origin"),
    host = request.headers.get("host");
  if (
    (origin && new URL(origin).host !== host) ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new HttpError(403, "Envie a mensagem pela tela do Ponto Vivo.");
}
