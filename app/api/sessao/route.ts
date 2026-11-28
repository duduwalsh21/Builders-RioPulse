import { cookies } from "next/headers";
import { z } from "zod";
import { HttpError, mesmaOrigem, tratar } from "@/lib/http";
import {
  COOKIE_DEMO,
  criarSessao,
  loginDemoAtivo,
  sessaoDoRequest,
} from "@/lib/demo/sessao";
import { PERFIS_DEMO, type PapelDemo } from "@/lib/demo/perfis";
export async function GET(request: Request) {
  return tratar(async () => ({
    ativo: loginDemoAtivo(),
    perfil: sessaoDoRequest(request),
  }));
}
export async function POST(request: Request) {
  return tratar(async () => {
    mesmaOrigem(request);
    if (!loginDemoAtivo())
      throw new HttpError(
        503,
        "O login de demonstração não está habilitado neste ambiente.",
      );
    const input = z
      .object({ email: z.email(), senha: z.string().max(100) })
      .parse(await request.json());
    const entry = Object.entries(PERFIS_DEMO).find(
      ([, p]) =>
        p.email === input.email.toLowerCase() && p.senha === input.senha,
    );
    if (!entry)
      throw new HttpError(
        401,
        "Confira o e-mail e a senha de demonstração mostrados nesta tela.",
      );
    if (!process.env.OPERATOR_TOKEN)
      throw new HttpError(
        503,
        "Configure OPERATOR_TOKEN no servidor para habilitar a sessão de demonstração.",
      );
    const [papel, perfil] = entry;
    (await cookies()).set(COOKIE_DEMO, criarSessao(papel as PapelDemo), {
      httpOnly: true,
      sameSite: "lax",
      secure: new URL(request.url).protocol === "https:",
      path: "/",
      maxAge: 8 * 3600,
    });
    return { ok: true, destino: perfil.destino };
  });
}
export async function DELETE(request: Request) {
  return tratar(async () => {
    mesmaOrigem(request);
    (await cookies()).delete(COOKIE_DEMO);
    return { ok: true };
  });
}
