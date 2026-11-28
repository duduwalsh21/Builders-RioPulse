import { tratar } from "@/lib/http";
import { estadoPublico } from "@/lib/motor/repository";
import { iaConfigurada } from "@/lib/investigador";
import { demonstracaoLocal } from "@/lib/acesso";
export async function GET(request: Request) {
  return tratar(async () => ({
    ...(await estadoPublico(
      new URL(request.url).searchParams.get("stop_id") ?? undefined,
    )),
    ia_configurada: iaConfigurada(),
    demo_local: demonstracaoLocal(request),
  }));
}
