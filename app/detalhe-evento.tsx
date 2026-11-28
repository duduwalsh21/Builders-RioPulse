"use client";
import { useState } from "react";
import { api, hora, nomes, useDados } from "./ui";
import type { estadoPublico } from "@/lib/motor/repository";
import type { Evidence } from "@/lib/motor/types";
import { AvisoPublico } from "./ponto-ui";
import { evidenciaCenario } from "@/lib/demo/cenarios";
import { Icon } from "./icones";
type Estado = Awaited<ReturnType<typeof estadoPublico>> & {
  ia_configurada: boolean;
};
type Event = Estado["eventos"][number];
type Dossier = {
  evento: Event;
  investigacao: {
    status: string;
    modelo: string;
    as_of: string;
    diagnostico: string | null;
    recomendacao: string | null;
    texto_sugerido: string | null;
    pontos_sugeridos: string[] | null;
    erro: string | null;
    passos: unknown;
  } | null;
  dossie: {
    observado_ate: string;
    limites: string;
    passagens: { veiculo: string; instante: string; disponivel_em: string }[];
    qualidade: unknown;
    validacoes: unknown;
  };
  pontos: Estado["pontos"];
};

export default function Detalhe({
  id,
  token,
  enabledIA,
  refresh,
  authorized,
  onPreview,
}: {
  id: number;
  token: string;
  enabledIA: boolean;
  refresh: () => void;
  authorized: boolean;
  onPreview: (stopId: string) => void;
}) {
  const [version, setVersion] = useState(0),
    [text, setText] = useState("");
  const [points, setPoints] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const { data, error: loadError } = useDados<Dossier>(
    `/api/eventos/${id}`,
    version,
  );
  async function act(path: string, body: unknown) {
    setBusy(true);
    setError("");
    try {
      const result = await api<{
        manual?: boolean;
        descartado?: boolean;
        pendente?: boolean;
      }>(`/api/eventos/${id}/${path}`, body, token);
      setMessage(
        result.manual
          ? "IA indisponível. Continue a avaliação manual."
          : result.descartado
            ? "A rodada mudou. Atualize a lista."
            : path === "investigar"
              ? result.pendente
                ? "Passo salvo. Continue a investigação para obter o dossiê."
                : "Investigação concluída. Confira o dossiê antes de decidir."
              : "Decisão registrada.",
      );
      setVersion((v) => v + 1);
      refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (!data)
    return (
      <p className="empty" role="status">
        {loadError || "Carregando dossiê…"}
      </p>
    );
  const e = data.evento,
    ev = e.evidencia as Evidence,
    done = ["publicado", "rejeitado", "encerrado_sem_aviso"].includes(e.status),
    allowed = points ?? (e.stop_id ? [e.stop_id] : []);
  const cenario = evidenciaCenario.safeParse(ev);
  return (
    <>
      <div className="section-title">
        <h2>{nomes[e.tipo]}</h2>
        <span className="line-number">{e.servico}</span>
      </div>
      <p className="muted small">
        Detectado às {hora(e.detectado_em)} · evidência até{" "}
        {hora(data.dossie.observado_ate)}
      </p>
      <nav className="review-navigation" aria-label="Etapas da revisão">
        <a href={`#investigacao-${id}`}>
          <Icon name="search" size={18} /> Investigação com IA
        </a>
        <a href={`#decisao-${id}`}>
          <Icon name="check" size={18} /> Decisão e publicação
        </a>
      </nav>
      <div className="evidence">
        <p>{ev.resumo}</p>
        <span className={`badge ${e.origem !== "real" ? "amber" : ""}`}>
          {e.origem === "real"
            ? "Evidência de GPS real"
            : "Inclui cenário sintético"}
        </span>
        {!!ev.ressalva && <p className="small muted">{String(ev.ressalva)}</p>}
      </div>
      {cenario.success && (
        <div className="mock-event-details">
          <h3>Ocorrência fictícia para testar a operação</h3>
          <p>
            Não é um acidente confirmado nem uma conclusão do GPS. Acréscimo de{" "}
            {cenario.data.atraso_min} min nas chegadas afetadas até{" "}
            {hora(cenario.data.fim_em)} do replay.
          </p>
          <button
            onClick={() => {
              setText(cenario.data.texto_aviso);
              setPoints([cenario.data.stop_id]);
            }}
          >
            Preparar aviso simulado
          </button>
          <p className="small muted">
            Esse botão preenche o rascunho. Mantenha “Simulação:” no início do
            texto e use Aprovar e publicar para exibi-lo ao passageiro.
          </p>
        </div>
      )}
      <details className="passages-disclosure">
        <summary>
          Passagens observadas
          <span>{data.dossie.passagens.length} registros</span>
        </summary>
        {data.dossie.passagens.length ? (
          <ol className="passages">
            {data.dossie.passagens.map((p, i) => (
              <li key={`${p.veiculo}-${i}`}>
                <time>{hora(p.instante)}</time>
                <span>{p.veiculo}</span>
                <small>recebido {hora(p.disponivel_em)}</small>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">Sem passagens suficientes neste recorte.</p>
        )}
      </details>
      <details>
        <summary>Ver evidência e qualidade dos dados</summary>
        <pre>
          {JSON.stringify(
            {
              evidencia: ev,
              qualidade: data.dossie.qualidade,
              embarques_sinteticos: data.dossie.validacoes,
            },
            null,
            2,
          )}
        </pre>
      </details>
      <section
        className="review-stage investigation-stage"
        id={`investigacao-${id}`}
        aria-labelledby={`investigacao-titulo-${id}`}
      >
        <div className="section-title">
          <h3 id={`investigacao-titulo-${id}`}>
            <Icon name="search" size={21} /> Investigação com IA
          </h3>
          <span className="muted small">
            {enabledIA ? "Groq / Gemini" : "Modo manual"}
          </span>
        </div>
        {data.investigacao ? (
          <>
            <p>
              {data.investigacao.diagnostico ??
                data.investigacao.erro ??
                "Investigação em andamento…"}
            </p>
            <p className="small muted">
              {data.investigacao.modelo} · {data.investigacao.status} · dados
              até {hora(data.investigacao.as_of)}
            </p>
            {data.investigacao.recomendacao && (
              <p>
                Recomendação:{" "}
                <strong>
                  {{
                    publicar: "publicar aviso",
                    nao_publicar: "não publicar",
                    verificar: "verificar antes de publicar",
                  }[data.investigacao.recomendacao] ??
                    data.investigacao.recomendacao}
                </strong>
              </p>
            )}
            {data.investigacao.texto_sugerido && (
              <button
                className="quiet"
                onClick={() => {
                  setText(data.investigacao!.texto_sugerido!);
                  setPoints(data.investigacao!.pontos_sugeridos ?? []);
                }}
              >
                Usar sugestão no aviso
              </button>
            )}
            {data.investigacao.status === "em_andamento" && (
              <button
                className="primary investigate-button"
                disabled={busy || !authorized}
                onClick={() => act("investigar", {})}
              >
                {busy ? "Consultando…" : "Continuar investigação"}
              </button>
            )}
            <details>
              <summary>Ferramentas consultadas</summary>
              <pre>{JSON.stringify(data.investigacao.passos, null, 2)}</pre>
            </details>
          </>
        ) : (
          <>
            <p className="small muted">
              {enabledIA
                ? "A IA recebe este recorte de evidências. Chamadas limitadas para preservar a cota gratuita."
                : "A IA ainda não está configurada. Você pode analisar a evidência e registrar a decisão."}
            </p>
            <button
              className="primary investigate-button"
              disabled={
                busy ||
                !authorized ||
                !enabledIA ||
                !e.elegivel_ia ||
                !!e.resolvido_em ||
                done
              }
              onClick={() => act("investigar", {})}
            >
              {busy ? "Processando…" : "Investigar com IA"}
            </button>
            {!e.elegivel_ia && (
              <p className="small muted">
                Confiança abaixo do mínimo para investigação por IA.
              </p>
            )}
          </>
        )}
      </section>
      <section
        className="review-stage decision-stage"
        id={`decisao-${id}`}
        aria-labelledby={`decisao-titulo-${id}`}
      >
        <h3 id={`decisao-titulo-${id}`}>
          <Icon name="check" size={21} /> Decisão do operador
        </h3>
        <p className="muted decision-intro">
          Confira o texto e os pontos de destino. O aviso só chega ao passageiro
          após sua aprovação.
        </p>
        {done ? (
          <div>
            <p className="feedback success">
              {nomes[e.status]}. Esta decisão já foi registrada.
            </p>
            {e.status === "publicado" && (
              <button
                onClick={() =>
                  onPreview(allowed[0] ?? e.stop_id ?? data.pontos[0].stop_id)
                }
              >
                Ver no Ponto Vivo
              </button>
            )}
          </div>
        ) : (
          <>
            <label htmlFor={`texto-aviso-${id}`}>Texto do aviso</label>
            <textarea
              id={`texto-aviso-${id}`}
              rows={3}
              maxLength={160}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Descreva a situação e o que o passageiro pode fazer."
            />
            <p className="small muted counter">
              {text.length}/160 caracteres · válido por 10 minutos simulados
            </p>
            <fieldset>
              <legend>Pontos que receberão o aviso</legend>
              <div className="point-options">
                {data.pontos.map((p) => (
                  <label className="checkbox" key={p.stop_id}>
                    <input
                      type="checkbox"
                      checked={allowed.includes(p.stop_id)}
                      disabled={
                        !allowed.includes(p.stop_id) && allowed.length >= 8
                      }
                      onChange={(e) =>
                        setPoints(
                          e.target.checked
                            ? [...allowed, p.stop_id]
                            : allowed.filter((s) => s !== p.stop_id),
                        )
                      }
                    />
                    {p.nome}
                  </label>
                ))}
              </div>
            </fieldset>
            {e.resolvido_em && (
              <p className="feedback">
                A ocorrência se resolveu às {hora(e.resolvido_em)}. A publicação
                está desabilitada.
              </p>
            )}
            {!!text.trim() && (
              <div className="notice-draft">
                <AvisoPublico
                  texto={text}
                  servico={e.servico}
                  sintetico={e.origem !== "real"}
                  rascunho
                />
              </div>
            )}
            <div className="decisions">
              <button
                className="primary approve-button"
                disabled={
                  busy ||
                  !authorized ||
                  !!e.resolvido_em ||
                  !text.trim() ||
                  !allowed.length
                }
                onClick={() =>
                  act("decisao", {
                    acao: "ajustou",
                    publicar: true,
                    texto: text,
                    pontos: allowed,
                  })
                }
              >
                <Icon name="check" size={18} />
                Aprovar e publicar
              </button>
              <button
                disabled={busy || !authorized}
                onClick={() =>
                  act("decisao", {
                    acao: "aceitou",
                    publicar: false,
                    texto: "",
                    pontos: [],
                  })
                }
              >
                Encerrar sem aviso
              </button>
              <button
                className="quiet"
                disabled={busy || !authorized}
                onClick={() =>
                  act("decisao", {
                    acao: "rejeitou",
                    publicar: false,
                    texto: "",
                    pontos: [],
                  })
                }
              >
                Rejeitar ocorrência
              </button>
            </div>
          </>
        )}
      </section>
      {(error || loadError) && (
        <p role="alert" className="feedback error">
          {error || loadError}
        </p>
      )}
      {message && (
        <p role="status" className="feedback success">
          {message}
        </p>
      )}
    </>
  );
}
