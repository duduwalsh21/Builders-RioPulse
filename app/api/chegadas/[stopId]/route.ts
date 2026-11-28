import { HttpError, tratar } from "@/lib/http";
import { estadoPublico } from "@/lib/motor/repository";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ stopId: string }> },
) {
  return tratar(async () => {
    const { stopId } = await params,
      r = await estadoPublico(stopId);
    if (!r.ponto) throw new HttpError(404, "Ponto não encontrado.");
    return {
      relogio: r.relogio,
      ponto: r.ponto,
      chegadas: r.chegadas,
      avisos: r.avisos,
      sintetico: r.sintetico,
    };
  });
}
