import { operador, tratar } from "@/lib/http";
import { proximaInvestigacao } from "@/lib/investigador";
export const maxDuration=45;
export async function POST(request:Request) { return tratar(async()=>{operador(request);return proximaInvestigacao();}); }
