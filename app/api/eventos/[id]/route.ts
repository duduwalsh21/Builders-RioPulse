import { z } from "zod";
import { tratar } from "@/lib/http";
import { snapshotEvento } from "@/lib/motor/repository";
import { ferramentasDoEvento } from "@/lib/motor/ferramentas";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return tratar(async () => {
    const id = z.coerce
        .number()
        .int()
        .positive()
        .parse((await params).id),
      s = await snapshotEvento(id);
    const kit = ferramentasDoEvento(s.event, s.state, s.context,s.impactos);
    return {
      evento: s.event,
      investigacao: s.investigation
        ? { ...s.investigation, contexto: undefined }
        : null,
      dossie: kit.resumirEvento(),
      pontos: kit.pontosPermitidos
        .map((p) => s.context.stops[p])
        .filter(Boolean),
    };
  });
}
