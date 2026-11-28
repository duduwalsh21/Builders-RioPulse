"use client";
import { useState } from "react";
import { CENARIOS_DEMO, type CodigoCenario } from "@/lib/demo/cenarios";
import { useDemo } from "./demo";
import { api, hora } from "./ui";
import { Icon } from "./icones";
export default function CenariosDemo({
  onEvento,
}: {
  onEvento: (id: number) => void;
}) {
  const { data, token, authorized, refresh } = useDemo();
  const [busy, setBusy] = useState<string | null>(null),
    [error, setError] = useState("");
  async function agir(cenario: CodigoCenario, acao: "ativar" | "encerrar") {
    setBusy(cenario);
    setError("");
    try {
      const r = await api<{ evento: { id: number } }>(
        "/api/cenarios-demo",
        { cenario, acao },
        token,
      );
      refresh();
      if (acao === "ativar") onEvento(r.evento.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="demo-scenarios" aria-labelledby="scenario-heading">
      <div className="scenario-heading">
        <div>
          <h2 id="scenario-heading">Cenários de mobilidade</h2>
          <p>
            Dados mockados · linha 483, sentido Penha · Botafogo de Futebol e
            Regatas
          </p>
        </div>
        <span className="badge amber">Simulação</span>
      </div>
      <p className="small muted">
        Ative uma situação para testar o impacto nas chegadas. O aviso só
        aparece ao passageiro depois da sua aprovação.
      </p>
      <div className="scenario-list">
        {CENARIOS_DEMO.map((c) => {
          const event = data?.cenarios_demo.find(
            (e) => (e.evidencia as { codigo?: string }).codigo === c.id,
          );
          const impact = data?.impactos_demo.find((i) => i.codigo === c.id);
          return (
            <article key={c.id} className="scenario-row">
              <Icon
                name={
                  c.id === "pane"
                    ? "bus"
                    : c.id === "transito"
                      ? "route"
                      : "alert"
                }
                size={23}
              />
              <div className="scenario-copy">
                <h3>{c.titulo}</h3>
                <p>{c.descricao}</p>
                <span className="small muted">
                  +{c.atraso_min} min simulados · duração de {c.duracao_min} min
                  {impact
                    ? ` · ativo até ${hora(impact.fim_em).slice(0, 5)}`
                    : event
                      ? " · encerrado nesta rodada"
                      : ""}
                </span>
              </div>
              <div className="scenario-actions">
                {event ? (
                  <>
                    <button onClick={() => onEvento(event.id)}>
                      Revisar evento
                    </button>
                    {impact && (
                      <button
                        className="quiet"
                        disabled={!!busy || !authorized}
                        onClick={() => agir(c.id, "encerrar")}
                      >
                        {busy === c.id ? "Encerrando…" : "Encerrar cenário"}
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    disabled={!!busy || !authorized || !data}
                    onClick={() => agir(c.id, "ativar")}
                  >
                    {busy === c.id
                      ? "Ativando…"
                      : `Simular ${c.id === "transito" ? "trânsito" : c.id}`}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <p className="small muted">
        Se houver mais de um cenário, vale o maior atraso; os minutos não são
        somados. Reiniciar a demo permite repetir os cenários.
      </p>
      {error && (
        <p role="alert" className="feedback error">
          {error}
        </p>
      )}
    </section>
  );
}
