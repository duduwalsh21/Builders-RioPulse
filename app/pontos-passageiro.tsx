"use client";
import { useDeferredValue, useState } from "react";
import type { ConsultaPontos, PontoCatalogo } from "@/lib/transporte/pontos";
import { useDados } from "./ui";
import { Icon } from "./icones";

export function BuscaPontos({
  selecionado,
  onSelect,
  compact = false,
}: {
  selecionado: string;
  onSelect: (ponto: PontoCatalogo) => void;
  compact?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [version, setVersion] = useState(0);
  const term = useDeferredValue(query);
  const { data, error } = useDados<ConsultaPontos>(
    `/api/pontos?q=${encodeURIComponent(term)}&selecionado=${encodeURIComponent(selecionado)}`,
    version,
    0,
  );
  return (
    <div className={`stop-search ${compact ? "stop-search-compact" : ""}`}>
      <label>
        Buscar por nome ou código do ponto
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ex.: Botafogo, Central…"
        />
      </label>
      {error && (
        <div className="feedback error" role="alert">
          {error}{" "}
          <button onClick={() => setVersion((v) => v + 1)}>
            Tentar novamente
          </button>
        </div>
      )}
      {!data && !error && (
        <p className="muted" role="status">
          Buscando pontos…
        </p>
      )}
      {data && (
        <>
          <p className="small muted stop-search-count" role="status">
            {data.total
              ? `${data.total} pontos encontrados${data.total > data.pontos.length ? ` · mostrando ${data.pontos.length}. Refine a busca.` : ""}`
              : "Nenhum ponto encontrado. Tente outro nome ou código."}
          </p>
          <ul className="stop-search-results" aria-label="Pontos encontrados">
            {data.pontos.map((p) => (
              <li key={p.stop_id}>
                <button
                  type="button"
                  onClick={() => onSelect(p)}
                  aria-label={`Selecionar ${p.nome}, ${p.stop_id}`}
                >
                  <Icon name="pin" size={20} />
                  <span>
                    <strong>{p.nome}</strong>
                    <small>
                      {p.stop_id}
                      {p.stop_id === selecionado ? " · ponto atual" : ""}
                    </small>
                    <span className="stop-search-lines">
                      {p.linhas.length
                        ? `Linhas ${p.linhas.map((l) => l.linha).join(", ")}`
                        : "Sem linhas cadastradas neste ponto"}
                    </span>
                  </span>
                  <Icon name="chevron" size={16} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export default function PontosPassageiro({
  stopId,
  onSelect,
}: {
  stopId: string;
  onSelect: (ponto: PontoCatalogo) => void;
}) {
  return (
    <section className="rider-directory" aria-labelledby="stops-title">
      <h1 id="stops-title">Estações/pontos</h1>
      <p className="muted">
        Encontre seu ponto de embarque e veja as linhas que passam por lá.
      </p>
      <BuscaPontos selecionado={stopId} onSelect={onSelect} />
      <p className="small muted">
        Cadastro de pontos de ônibus da Prefeitura. Os códigos ajudam a
        distinguir pontos de sentidos opostos.
      </p>
    </section>
  );
}
