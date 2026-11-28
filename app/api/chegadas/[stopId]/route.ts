import { HttpError, tratar } from "@/lib/http";
import { estadoPublico } from "@/lib/motor/repository";
import { carregarRede } from "@/lib/transporte/rede";
import { montarPainelPonto } from "@/lib/transporte/painel-ponto";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ stopId: string }> },
) {
  return tratar(async () => {
    const { stopId } = await params,
      r = await estadoPublico(stopId);
    if (!r.ponto) throw new HttpError(404, "Ponto não encontrado.");
    const rede = await carregarRede().catch((error: unknown) => {
      if (error instanceof Error && error.message === "GTFS_CIDADE_AUSENTE")
        return null;
      throw error;
    });
    return {
      relogio: r.relogio,
      ponto: r.ponto,
      chegadas: r.chegadas,
      avisos: r.avisos,
      sintetico: r.sintetico,
      painel: montarPainelPonto({
        stopId,
        agora: r.relogio.agora,
        previsoes: r.chegadas,
        rede,
        impactos: r.impactos_demo,
        eventosPublicados: r.avisos.map((a) => a.evento_id),
      }),
    };
  });
}
