"use client";
import { useState } from "react";
import Link from "next/link";
import { Icon } from "./icones";
import type { Dashboard } from "./demo";

export default function PreviaPublica({
  stopId,
  pontos,
  onStop,
}: {
  stopId: string;
  pontos: Dashboard["pontos"];
  onStop: (id: string) => void;
}) {
  const [view, setView] = useState<"ponto" | "celular">("ponto");
  const [copied, setCopied] = useState("");
  const url = `${view === "ponto" ? "/totem/" : "/p/"}${encodeURIComponent(stopId)}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL(url, location.origin).href);
      setCopied("Link copiado.");
    } catch {
      setCopied("Use Abrir em nova aba para copiar o endereço.");
    }
  }
  return (
    <section className="public-preview" aria-label="Prévia das telas públicas">
      <div className="preview-controls">
        <label>
          Ponto exibido
          <select
            value={stopId}
            onChange={(e) => {
              onStop(e.target.value);
              setCopied("");
            }}
          >
            {pontos.map((p) => (
              <option key={p.stop_id} value={p.stop_id}>
                {p.nome} · {p.stop_id}
              </option>
            ))}
          </select>
        </label>
        <div className="preview-switch" aria-label="Tela da prévia">
          <button
            aria-pressed={view === "ponto"}
            onClick={() => {
              setView("ponto");
              setCopied("");
            }}
          >
            <Icon name="screen" size={18} />
            Painel do ponto
          </button>
          <button
            aria-pressed={view === "celular"}
            onClick={() => {
              setView("celular");
              setCopied("");
            }}
          >
            <Icon name="phone" size={18} />
            Celular
          </button>
        </div>
      </div>
      <div className="preview-caption">
        <p>
          Esta é a tela pública do ponto selecionado. Somente avisos aprovados e
          ainda válidos aparecem aqui.
        </p>
        <div>
          <button onClick={copy}>Copiar link</button>
          <Link href={url} target="_blank" rel="noopener noreferrer">
            Abrir em nova aba
            <Icon name="arrow" size={16} />
          </Link>
        </div>
      </div>
      {copied && (
        <p role="status" className="preview-copy-status">
          {copied}
        </p>
      )}
      <div
        className={`preview-stage ${view === "celular" ? "preview-stage-phone" : ""}`}
      >
        <iframe
          key={url}
          src={url}
          title={
            view === "ponto"
              ? "Prévia do painel Ponto Vivo"
              : "Prévia do passageiro no celular"
          }
          className="preview-frame"
        />
      </div>
    </section>
  );
}
