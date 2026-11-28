import { Suspense } from "react";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import Operacao from "./operacao";
import {
  COOKIE_DEMO,
  loginDemoAtivo,
  verificarSessao,
} from "@/lib/demo/sessao";
import { PONTO_DEMO } from "@/lib/demo/perfis";
async function OperacaoComPerfil() {
  if (loginDemoAtivo()) {
    // A expiração da sessão usa a hora real; só avalie quando houver uma requisição.
    await connection();
    const perfil = verificarSessao((await cookies()).get(COOKIE_DEMO)?.value);
    if (!perfil) redirect("/login");
    if (perfil.papel === "passageiro") redirect(`/p/${PONTO_DEMO}`);
  }
  return <Operacao />;
}
export default function Home() {
  return (
    <Suspense fallback={<p className="empty">Abrindo demonstração…</p>}>
      <OperacaoComPerfil />
    </Suspense>
  );
}
