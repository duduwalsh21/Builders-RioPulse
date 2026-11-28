import {
  consultarAgenda,
  pedidoAgenda,
  salvarAgenda,
} from "@/lib/lembretes/agenda";
import { passageiroDemo, tratar } from "@/lib/http";

export async function GET(request: Request) {
  return tratar(async () => {
    passageiroDemo(request);
    return consultarAgenda();
  });
}
export async function POST(request: Request) {
  return tratar(async () => {
    passageiroDemo(request);
    return salvarAgenda(pedidoAgenda.parse(await request.json()));
  });
}
