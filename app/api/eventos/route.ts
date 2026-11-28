import { tratar } from "@/lib/http";
import { estadoPublico } from "@/lib/motor/repository";
export async function GET(request: Request) {
  return tratar(async () => {
    const r = await estadoPublico(
      new URL(request.url).searchParams.get("stop_id") ?? undefined,
    );
    return { relogio: r.relogio, eventos: r.eventos };
  });
}
