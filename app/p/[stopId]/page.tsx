import { Suspense } from "react";
import Passageiro from "@/app/passageiro";
async function Content({ params }: { params: Promise<{ stopId: string }> }) {
  const { stopId } = await params;
  return <Passageiro key={stopId} stopId={stopId} />;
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
