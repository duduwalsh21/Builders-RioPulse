"use client";
import Link from "next/link";
import { useState } from "react";
import { useDemo } from "../demo";
import { api, hora, Marca, useDados } from "../ui";
import { Tema } from "../tema";
import ChatPassageiro from "../chat-passageiro";
import type { Dossie } from "@/lib/investigador";
import type { Passo } from "@/lib/agentes/investigacao-tools";
type Fila = {
  vazio?: boolean;
  pendente: boolean;
  mensagem?: string;
  investigacao?: {
    evento_id: number;
    status: string;
    passos: Passo[];
    dossie: Dossie | null;
    erro: string | null;
    cursor: number;
  };
};
export default function TesteAgentes() {
  const { token, authorized, access, data } = useDemo();
  const [response, setResult] = useState<Fila | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function avancar() {
    setBusy(true);
    setError("");
    try {
      setResult(await api<Fila>("/api/investigacoes/proximo", {}, token));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const { data: initial } = useDados<Fila>("/api/investigacoes/proximo", 0, 0);
  const result = response ?? initial;
  const inv = result?.investigacao,
    d = inv?.dossie;
  return (
    <div className="agent-test">
      <header className="agent-test-header">
        <Marca />
        <div>
          <Link href="/">Voltar à operação</Link>
          <Tema />
        </div>
      </header>
      <main>
        <div className="agent-test-title">
          <h1>Teste dos agentes</h1>
          <p>
            Botafogo de Futebol e Regatas · 21 nov 2026 ·{" "}
            {data ? hora(data.relogio.agora) : "Carregando relógio"} no replay
          </p>
        </div>
        <div className="agent-test-columns">
          <section className="investigator-test">
            <h2>Investigador da Prefeitura</h2>
            <p className="muted">
              Analisa um evento por vez. Cada clique avança uma decisão; os
              passos ficam salvos para continuar depois.
            </p>
            {!authorized ? (
              <button onClick={access}>Acessar como operador</button>
            ) : (
              <button className="primary" disabled={busy} onClick={avancar}>
                {busy
                  ? "Investigando…"
                  : result?.pendente
                    ? "Continuar investigação"
                    : "Investigar próximo evento"}
              </button>
            )}
            <p className="small muted">
              Até cinco consultas por evento. O agente nunca publica avisos.
            </p>
            {error && (
              <p className="feedback error" role="alert">
                {error}
              </p>
            )}
            {result?.vazio && (
              <p role="status" className="feedback">
                {result.mensagem}
              </p>
            )}
            {inv && (
              <div className="investigation-output">
                <h3>Evento {inv.evento_id}</h3>
                <p className="small muted">
                  {inv.status} · {inv.passos.length}/5 ferramentas consultadas
                </p>
                <ol className="investigation-steps">
                  {inv.passos.map((p, i) => (
                    <li key={i}>
                      <strong>{p.ferramenta.replaceAll("_", " ")}</strong>
                      <time dateTime={p.as_of}>
                        Dados até {hora(p.as_of)} no replay
                      </time>
                      <details>
                        <summary>Entrada e evidência consultada</summary>
                        <pre>
                          {JSON.stringify(
                            {
                              entrada: p.entrada,
                              resultado: p.resultado,
                              as_of: p.as_of,
                              execucao_real_utc: p.horario,
                            },
                            null,
                            2,
                          )}
                        </pre>
                      </details>
                    </li>
                  ))}
                </ol>
                {inv.erro && <p className="feedback">{inv.erro}</p>}
                {d && (
                  <div className="investigation-dossier">
                    <h3>Dossiê para decisão humana</h3>
                    <p>{d.resumo}</p>
                    <dl>
                      <div>
                        <dt>Evento real</dt>
                        <dd>{d.real}</dd>
                      </div>
                      <div>
                        <dt>Gravidade</dt>
                        <dd>{d.gravidade}</dd>
                      </div>
                      <div>
                        <dt>Confiança heurística</dt>
                        <dd>{Math.round(d.confianca * 100)}%</dd>
                      </div>
                    </dl>
                    <ul>
                      {d.evidencias.map((e, i) => (
                        <li key={i}>{e}</li>
                      ))}
                    </ul>
                    <p>
                      <strong>
                        {d.recomendacao === "avisar"
                          ? "Sugere avisar"
                          : "Sugere não avisar"}
                      </strong>{" "}
                      · reavaliar em {d.reavaliar_em_min} min
                    </p>
                    {d.texto_aviso && <blockquote>{d.texto_aviso}</blockquote>}
                    <details>
                      <summary>Dossiê completo validado</summary>
                      <pre>{JSON.stringify(d, null, 2)}</pre>
                    </details>
                    <Link href="/">Abrir operação para decidir</Link>
                  </div>
                )}
              </div>
            )}
          </section>
          <section className="assistant-test">
            <ChatPassageiro stopId="2020O00082C0" />
          </section>
        </div>
        <footer className="agent-test-footer">
          <Link href="/p/2020O00082C0">Abrir no celular</Link>
          <Link href="/totem/2020O00082C0">Ver Ponto Vivo</Link>
        </footer>
      </main>
    </div>
  );
}
