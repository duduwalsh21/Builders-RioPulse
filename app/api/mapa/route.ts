import { db, schema } from "@/lib/db";
import { tratar } from "@/lib/http";

export async function GET(request: Request) {
  void request.url;
  return tratar(async () =>
    db
      .select({
        id: schema.trajeto.shape_id,
        linha: schema.trajeto.servico,
        destino: schema.trajeto.destino,
        pontos: schema.trajeto.geometria,
      })
      .from(schema.trajeto),
  );
}
