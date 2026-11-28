"use client";
import { useState } from "react";
import type { RespostaAssistente, CartaoRota } from "@/lib/assistente";
import { api, hora, useDados } from "./ui";
import { Icon } from "./icones";

type Turno = { pergunta: string; resposta: RespostaAssistente };
function RotaCard({ r }: { r: CartaoRota }) {
  return (
    <article className="route-result">
      <header>
        <div className="route-lines">
          {r.linhas.map((l, i) => (
            <span key={`${l}-${i}`} className="line-number">
              {l}
            </span>
          ))}
        </div>
        <strong>{r.baldeacao ? "1 baldeação" : "Direto"}</strong>
      </header>
      {r.caminhada_inicial_m > 30 && (
        <p className="small">
          Caminhe cerca de {r.caminhada_inicial_m} m até{" "}
          {r.trechos[0].embarque.nome}.
        </p>
      )}
      {r.trechos.map((t, i) => (
        <div className="route-leg" key={`${t.padrao}-${i}`}>
          <p>
            <strong>
              {t.linha} · {t.sentido}
            </strong>
          </p>
          <p>Embarque: {t.embarque.nome}</p>
          <p>Desça: {t.desembarque.nome}</p>
          <p className="route-estimate">
            {r.proximo_onibus[i].texto}
            <small>{r.proximo_onibus[i].origem}</small>
          </p>
          {i === 0 && r.baldeacao && (
            <p className="route-transfer">
              Troque em {r.baldeacao.embarque.nome}.{" "}
              {r.baldeacao.caminhada_m > 20
                ? `Caminhada estimada de ${r.baldeacao.caminhada_m} m (${r.baldeacao.caminhada_min} min).`
                : "Embarque no mesmo ponto."}
            </p>
          )}
        </div>
      ))}
      {r.caminhada_final_m > 30 && (
        <p className="small">
          Depois, cerca de {r.caminhada_final_m} m a pé até o destino de
          referência.
        </p>
      )}
      {r.avisos.map((a) => (
        <p className="route-notice" key={a.id}>
          <Icon name="alert" size={16} />
          <span>
            {a.texto}
            {a.origem !== "real" && <small>Inclui dados sintéticos</small>}
          </span>
        </p>
      ))}
      {!r.avisos.length && (
        <p className="small muted">
          Sem aviso oficial ativo para estas linhas.
        </p>
      )}
    </article>
  );
}
function Resposta({
  r,
  onDestino,
  busy,
}: {
  r: RespostaAssistente;
  onDestino: (id: string) => void;
  busy: boolean;
}) {
  const [limit, setLimit] = useState(3),
    [confirmed, setConfirmed] = useState(false),
    [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  async function confirmar() {
    setSaving(true);
    setError("");
    try {
      await api("/api/lembretes", { proposta_id: r.proposta_lembrete!.id });
      setConfirmed(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="chat-answer">
      <p>{r.texto}</p>
      {r.destino && (
        <p className="small muted">
          Destino usado: {r.destino.nome} ·{" "}
          {r.destino.stop_id ?? "endereço OpenStreetMap"}
        </p>
      )}
      {r.destinos.length > 1 && (
        <details>
          <summary>Escolher outra parada de destino</summary>
          <div className="destination-choices">
            {r.destinos
              .filter((d) => d.stop_id)
              .map((d) => (
                <button
                  key={d.stop_id}
                  disabled={busy}
                  onClick={() => onDestino(d.stop_id!)}
                >
                  {d.nome}
                  <small>{d.stop_id}</small>
                </button>
              ))}
          </div>
        </details>
      )}
      {r.cartoes.length > 0 && (
        <>
          <p className="small muted">
            {r.cartoes.length} combinações · dados às{" "}
            {hora(r.observado_em).slice(0, 5)} do replay
          </p>
          <div className="route-results">
            {r.cartoes.slice(0, limit).map((c) => (
              <RotaCard key={c.id} r={c} />
            ))}
          </div>
          {limit < r.cartoes.length && (
            <button className="quiet" onClick={() => setLimit((n) => n + 5)}>
              Mostrar mais opções ({r.cartoes.length - limit})
            </button>
          )}
        </>
      )}
      {r.proposta_lembrete && (
        <div className="reminder-proposal">
          <h4>Lembrete da linha {r.proposta_lembrete.linha}</h4>
          <p>
            {r.proposta_lembrete.antecedencia_min} min antes da previsão de
            chegada. O aviso aparece aqui enquanto esta tela estiver aberta.
          </p>
          <button
            className="primary"
            disabled={saving || confirmed}
            onClick={confirmar}
          >
            {confirmed
              ? "Lembrete confirmado"
              : saving
                ? "Confirmando…"
                : "Confirmar lembrete"}
          </button>
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}
export default function ChatPassageiro({ stopId }: { stopId: string }) {
  const [text, setText] = useState(""),
    [turns, setTurns] = useState<Turno[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const { data: reminders } = useDados<
    { id: number; servico: string; status: string }[]
  >("/api/lembretes", 0, 5000);
  async function enviar(message: string, destino_id?: string) {
    if (busy || !message.trim()) return;
    setBusy(true);
    setError("");
    try {
      const resposta = await api<RespostaAssistente>("/api/assistente", {
        mensagem: message,
        ponto: stopId,
        ...(destino_id ? { destino_id } : {}),
      });
      setTurns((t) => [...t, { pergunta: message, resposta }]);
      setText("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="passenger-chat"
      aria-labelledby={`chat-title-${stopId}`}
    >
      <h2 id={`chat-title-${stopId}`}>Para onde você vai?</h2>
      <p className="muted">
        Consulte linhas e baldeações a partir deste ponto.
      </p>
      {!turns.length && (
        <div className="chat-suggestions">
          {["Quero ir pra Copacabana", "Como chego no Maracanã?"].map((q) => (
            <button key={q} disabled={busy} onClick={() => enviar(q)}>
              {q}
              <Icon name="arrow" size={16} />
            </button>
          ))}
        </div>
      )}
      {reminders
        ?.filter((r) => r.status === "disparado")
        .map((r) => (
          <p className="feedback success" role="status" key={r.id}>
            A linha {r.servico} está dentro da antecedência do seu lembrete.
            Confira a previsão antes de embarcar.
          </p>
        ))}
      <div className="chat-conversation" aria-live="polite" aria-busy={busy}>
        {turns.map((t, i) => (
          <div className="chat-turn" key={i}>
            <p className="chat-question">
              <span>Você</span>
              {t.pergunta}
            </p>
            <Resposta
              r={t.resposta}
              busy={busy}
              onDestino={(id) => enviar("Usar esta parada de destino", id)}
            />
          </div>
        ))}
      </div>
      <form
        className="chat-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar(text);
        }}
      >
        <label htmlFor={`message-${stopId}`}>Sua mensagem</label>
        <textarea
          id={`message-${stopId}`}
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={600}
          placeholder="Destino ou pedido de lembrete"
          disabled={busy}
        />
        <button className="primary" disabled={busy || !text.trim()}>
          {busy ? "Consultando trajetos…" : "Enviar mensagem"}
        </button>
      </form>
      {error && (
        <p role="alert" className="feedback error">
          {error} Sua mensagem foi mantida para tentar novamente.
        </p>
      )}
      <p className="chat-footnote">
        Demonstração com o usuário Eduardo. Caminhadas aproximadas em linha
        reta: até 400 m para embarcar, 300 m na troca e 600 m no destino.
        Confira travessias e acessos. Uma opção por combinação de linha e
        sentido; variantes de itinerário podem não estar representadas.
      </p>
      <p className="chat-footnote">
        Intervalo programado não indica quando o próximo ônibus chega. As
        estimativas da segunda linha não garantem a conexão.
      </p>
      <p className="chat-footnote">
        Paradas: GTFS da Prefeitura. Busca de endereços:{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap
        </a>
        .
      </p>
    </section>
  );
}
