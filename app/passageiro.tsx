"use client";
import Link from "next/link";
import { useState } from "react";
import { Tema } from "./tema";
import { Icon } from "./icones";
import { hora } from "./ui";
import CartaoDemo from "./cartao-demo";
import {
  AtualizacaoPonto,
  AvisoPublico,
  FalhaPonto,
  minutosChegada,
  SemPrevisao,
  usePonto,
} from "./ponto-ui";

export default function Passageiro({ stopId }: { stopId: string }) {
  const { data, error, retry } = usePonto(stopId);
  const [tab, setTab] = useState<"chegadas" | "avisos" | "cartao">("chegadas");
  const [line, setLine] = useState("");
  const lines = [
    ...new Set([
      ...(data?.chegadas.map((p) => p.servico) ?? []),
      ...(line ? [line] : []),
    ]),
  ];
  function changeTab(nextTab: typeof tab) {
    setTab(nextTab);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  const arrivals =
    data?.chegadas.filter((p) => !line || p.servico === line) ?? [];
  const next = arrivals[0];
  return (
    <div className="rider-shell">
      <header className="rider-header">
        <Link className="point-brand" href={`/p/${stopId}`}>
          <Icon name="pin" size={24} />
          <strong>Ponto Vivo</strong>
        </Link>
        <Tema />
      </header>
      <div className="rider-demo">
        <span>Demonstração · 21 nov 2026</span>
        <time>
          {data
            ? `${hora(data.relogio.agora).slice(0, 5)} · Rio`
            : "Horário simulado"}
        </time>
      </div>
      <main className="rider-main">
        {error && <FalhaPonto error={error} retry={retry} />}
        {!data && !error && (
          <p className="empty" role="status">
            Consultando o ponto…
          </p>
        )}
        {data && (
          <>
            <div className="rider-stop">
              <h1>{data.ponto!.nome}</h1>
              <p>
                <Icon name="pin" size={15} />
                Seu ponto nesta demonstração
              </p>
            </div>
            {tab === "chegadas" && (
              <>
                <div className="rider-section-heading">
                  <h2>Próximos ônibus</h2>
                  <span>Chegada estimada</span>
                </div>
                {(lines.length > 1 || line) && (
                  <div
                    className="rider-line-filter"
                    aria-label="Filtrar chegadas por linha"
                  >
                    {["", ...lines].map((l) => (
                      <button
                        key={l}
                        aria-pressed={line === l}
                        onClick={() => setLine(l)}
                      >
                        {l || "Todas as linhas"}
                      </button>
                    ))}
                  </div>
                )}
                {next ? (
                  <>
                    <article className="rider-next">
                      <div className="rider-next-route">
                        <span className="rider-line">{next.servico}</span>
                        <div>
                          <h3>{next.destino}</h3>
                          <p>Próximo ônibus</p>
                        </div>
                        <Icon name="bus" size={28} />
                      </div>
                      <div className="rider-next-time">
                        <strong>
                          {minutosChegada(
                            next.chegada_prevista,
                            data.relogio.agora,
                          )}
                          <span> min</span>
                        </strong>
                        <span>
                          Previsão às {hora(next.chegada_prevista).slice(0, 5)}
                        </span>
                      </div>
                      <p>Estimativa pelo GPS. O tempo pode mudar.</p>
                    </article>
                    {arrivals.length > 1 && (
                      <div className="rider-following">
                        <h3>Depois desse</h3>
                        {arrivals.slice(1).map((p) => (
                          <div
                            className="rider-arrival"
                            key={`${p.servico}-${p.id_veiculo}`}
                          >
                            <span className="line-number">{p.servico}</span>
                            <div>
                              <strong>{p.destino}</strong>
                              <span>
                                Às {hora(p.chegada_prevista).slice(0, 5)}
                              </span>
                            </div>
                            <strong>
                              {minutosChegada(
                                p.chegada_prevista,
                                data.relogio.agora,
                              )}{" "}
                              <small>min</small>
                            </strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <SemPrevisao />
                )}
                <button
                  className="rider-notice-link"
                  onClick={() => changeTab("avisos")}
                >
                  <Icon name="alert" />
                  <span>
                    <strong>
                      {data.avisos.length
                        ? `${data.avisos.length} ${data.avisos.length === 1 ? "aviso neste ponto" : "avisos neste ponto"}`
                        : "Avisos do seu ponto"}
                    </strong>
                    <small>
                      {data.avisos.length
                        ? "Confira as orientações da operação"
                        : "Nenhum aviso publicado agora"}
                    </small>
                  </span>
                  <Icon name="chevron" size={18} />
                </button>
                <AtualizacaoPonto data={data} />
              </>
            )}
            {tab === "avisos" && (
              <section
                className="rider-notices"
                aria-labelledby="notices-title"
              >
                <h2 id="notices-title">Avisos do ponto</h2>
                <p className="muted">
                  Orientações revisadas pela operação para quem espera aqui.
                </p>
                {data.avisos.length ? (
                  data.avisos.map((a) => (
                    <AvisoPublico
                      key={a.id}
                      texto={a.texto}
                      servico={a.servico}
                      validoAte={a.valido_ate}
                      sintetico={a.origem !== "real"}
                    />
                  ))
                ) : (
                  <div className="public-empty">
                    <Icon name="check" size={30} />
                    <h3>Nenhum aviso publicado agora</h3>
                    <p>
                      Quando houver uma orientação aprovada para este ponto, ela
                      aparecerá aqui.
                    </p>
                  </div>
                )}
                <AtualizacaoPonto data={data} />
              </section>
            )}
            {tab === "cartao" && <CartaoDemo />}
            <footer className="rider-footer">
              <p>
                GPS real em replay. Cartão e embarques são dados sintéticos, sem
                integração com o Jaé.
              </p>
              <Link href={`/totem/${stopId}`}>
                Ver painel do ponto
                <Icon name="arrow" size={14} />
              </Link>
            </footer>
          </>
        )}
      </main>
      <nav className="rider-nav" aria-label="Navegação do passageiro">
        <button
          aria-current={tab === "chegadas" ? "page" : undefined}
          onClick={() => changeTab("chegadas")}
        >
          <Icon name="bus" />
          Meu ponto
        </button>
        <button
          aria-current={tab === "avisos" ? "page" : undefined}
          onClick={() => changeTab("avisos")}
        >
          <Icon name="alert" />
          Avisos
          {data && data.avisos.length > 0 && (
            <span className="rider-unread">{data.avisos.length}</span>
          )}
        </button>
        <button
          aria-current={tab === "cartao" ? "page" : undefined}
          onClick={() => changeTab("cartao")}
        >
          <Icon name="card" />
          Meu cartão
        </button>
      </nav>
    </div>
  );
}
