import { Suspense } from "react";
import PontoVivo from "@/app/ponto-vivo";
async function Content({ params }: { params: Promise<{ stopId: string }> }) {
  const { stopId } = await params;
  return <PontoVivo stopId={stopId} />;
}
export default function Page({
  params,
}: {
  params: Promise<{ stopId: string }>;
}) {
  return (
    <Suspense fallback={<p className="empty">Carregando ponto…</p>}>
      <Content params={params} />
    </Suspense>
  );
}
