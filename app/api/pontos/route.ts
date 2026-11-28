import { z } from "zod";
import { tratar, HttpError } from "@/lib/http";
import { carregarRede } from "@/lib/transporte/rede";
import { consultarPontos } from "@/lib/transporte/pontos";

export async function GET(request: Request) {
  return tratar(async () => {
    const params = new URL(request.url).searchParams;
    const query = z
      .string()
      .max(120)
      .parse(params.get("q") ?? "");
    const stop = z
      .string()
      .max(80)
      .parse(params.get("selecionado") ?? "");
    const rede = await carregarRede().catch(() => {
      throw new HttpError(
        503,
        "Não foi possível consultar os pontos. Tente novamente.",
      );
    });
    return consultarPontos(rede, query, stop);
  });
}
