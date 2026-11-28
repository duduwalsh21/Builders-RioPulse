"use client";
import { useState } from "react";
import type { estadoPublico } from "@/lib/motor/repository";
import type { PainelPonto } from "@/lib/transporte/painel-ponto";
import { hora, useDados } from "./ui";
import { Icon } from "./icones";

export type DadosPonto = Pick<
  Awaited<ReturnType<typeof estadoPublico>>,
  "relogio" | "ponto" | "chegadas" | "avisos" | "sintetico"
> & { painel?: PainelPonto };
export function usePonto(stopId: string) {
  const [version, setVersion] = useState(0);
  const result = useDados<DadosPonto>(
    `/api/chegadas/${encodeURIComponent(stopId)}`,
    version,
    2000,
  );
  return {
    ...result,
    data: result.data?.ponto?.stop_id === stopId ? result.data : null,
    retry: () => setVersion((v) => v + 1),
  };
}
export function FalhaPonto({
  error,
  retry,
}: {
  error: string;
  retry: () => void;
}) {
  return (
    <div className="public-error" role="alert">
      <Icon name="alert" />
      <div>
        <strong>Não foi possível atualizar o ponto.</strong>
        <p>
          {error} Os horários abaixo, quando disponíveis, são da última
          atualização.
        </p>
      </div>
      <button onClick={retry}>Tentar novamente</button>
    </div>
  );
}
export function AvisoPublico({
  texto,
  servico,
  validoAte,
  sintetico = false,
  rascunho = false,
}: {
  texto: string;
  servico: string | null;
  validoAte?: string | Date | null;
  sintetico?: boolean;
  rascunho?: boolean;
}) {
  return (
    <article className="notice-public">
      <div className="notice-symbol">
        <Icon name="alert" size={22} />
      </div>
      <div>
        <h3>
          {rascunho ? "Prévia do aviso" : "Aviso da operação"}
          {servico ? ` · linha ${servico}` : ""}
        </h3>
        <p className="notice-text">{texto}</p>
        <p className="notice-meta">
          {rascunho
            ? "Ainda não publicado. Depende da sua aprovação."
            : `Válido até ${hora(validoAte)} no horário simulado.`}
          {sintetico ? " Inclui dados sintéticos de demonstração." : ""}
        </p>
      </div>
    </article>
  );
}
export function SemPrevisao() {
  return (
    <div className="public-empty">
      <Icon name="bus" size={30} />
      <h2>Sem previsão disponível agora</h2>
      <p>
        Estamos sem posição recente suficiente para calcular a chegada. Isso não
        significa ausência de ônibus.
      </p>
    </div>
  );
}
export function AtualizacaoPonto({ data }: { data: DadosPonto }) {
  return (
    <div className="point-update">
      <Icon name="clock" size={15} />
      <p>
        Atualizado com dados disponíveis até{" "}
        <time>{hora(data.relogio.processado_ate)}</time>.{" "}
        {data.relogio.pausado ? "Replay pausado." : "Replay em andamento."}
      </p>
    </div>
  );
}
export function minutosChegada(previsao: number, agora: number) {
  return Math.max(0, Math.ceil((previsao - agora) / 60_000));
}
