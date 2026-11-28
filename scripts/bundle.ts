import { carregarDados } from "./preprocess";
import { criarContexto } from "@/lib/motor/contexto";
import type { Gps } from "@/lib/motor/types";

export async function carregarBundle() {
  const data = await carregarDados();
  const context = criarContexto({
    ...data,
    intervalos: data.intervalos.linhas,
  });
  const gps: Gps[] = data.gps.registros.map((r, i) => ({
    id: i + 1,
    id_veiculo: r.id_veiculo,
    servico: r.servico ?? null,
    shape_id: r.shape_id ?? null,
    lat: r.lat,
    lon: r.lon,
    datetime: r.datetime.getTime(),
    minuto_utc: r.minuto_utc.getTime(),
  }));
  return { data, context, gps };
}
