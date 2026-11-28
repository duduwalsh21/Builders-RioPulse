import { z } from "zod";
import { operador, tratar } from "@/lib/http";
import { investigar } from "@/lib/investigador";
export const maxDuration = 60;
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return tratar(async () => {
    operador(request);
    return investigar(
      z.coerce
        .number()
        .int()
        .positive()
        .parse((await params).id),
    );
  });
}
