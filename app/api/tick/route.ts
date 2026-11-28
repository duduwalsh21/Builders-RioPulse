import { tratar } from "@/lib/http";
import { tick } from "@/lib/motor/repository";
export async function POST() {
  return tratar(async () => {
    const { state } = await tick();
    return { rodada: state.rodada, processado_ate: state.processado };
  });
}
