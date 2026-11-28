import { Suspense } from "react";
import Passageiro from "@/app/passageiro";
async function Content({
  params,
  searchParams,
}: {
  params: Promise<{ stopId: string }>;
  searchParams: Promise<{ aba?: string }>;
}) {
  const [{ stopId }, query] = await Promise.all([params, searchParams]);
  return (
    <Passageiro
      key={`${stopId}-${query.aba ?? ""}`}
      stopId={stopId}
      abrirLembretes={query.aba === "lembretes"}
    />
  );
}
export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ stopId: string }>;
  searchParams: Promise<{ aba?: string }>;
}) {
  return (
    <Suspense fallback={<p className="empty">Carregando ponto…</p>}>
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}
