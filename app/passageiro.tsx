"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Tema } from "./tema";
import { Icon } from "./icones";
import { hora } from "./ui";
import ChatPassageiro from "./chat-passageiro";
import CartaoDemo from "./cartao-demo";
import PerfilDemo from "./perfil-demo";
import PontosPassageiro from "./pontos-passageiro";
import LembretesPassageiro, {
  useAgendaPassageiro,
} from "./lembretes-passageiro";
import {
  AtualizacaoPonto,
  AvisoPublico,
  FalhaPonto,
  minutosChegada,
  SemPrevisao,
  usePonto,
} from "./ponto-ui";

export default function Passageiro({
  stopId,
  abrirLembretes = false,
}: {
  stopId: string;
  abrirLembretes?: boolean;
}) {
  const router = useRouter();
  const agenda = useAgendaPassageiro();
  const { data, error, retry } = usePonto(stopId);
  const [tab, setTab] = useState<
    "chegadas" | "avisos" | "cartao" | "trajeto" | "pontos" | "lembretes"
  >(abrirLembretes ? "lembretes" : "chegadas");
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
      <PerfilDemo />
      <main className="rider-main">
        {error && <FalhaPonto error={error} retry={retry} />}
        {!data && !error && (
          <p className="empty" role="status">
            Consultando o ponto…
          </p>
        )}
        {data && (
          <>
            {!!agenda.pendentes.length && tab !== "lembretes" && (
              <button
                className="reminder-inbox"
                onClick={() => changeTab("lembretes")}
              >
                <Icon name="bell" />
                <span>
                  <strong>
                    {agenda.pendentes.length === 1
                      ? "Você tem um lembrete de ônibus"
                      : `Você tem ${agenda.pendentes.length} lembretes de ônibus`}
                  </strong>
                  <small>Confira as chegadas das linhas que acompanha</small>
                </span>
                <Icon name="chevron" size={16} />
              </button>
            )}
            {!["pontos", "lembretes"].includes(tab) && (
              <div className="rider-stop">
                <h1>{data.ponto!.nome}</h1>
                <p>
                  <Icon name="pin" size={15} />
                  Seu ponto nesta demonstração
                </p>
              </div>
            )}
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
                      <p>
                        {next.atraso_simulado_min
                          ? `Inclui +${next.atraso_simulado_min} min de atraso simulado. Dados mockados.`
                          : "Estimativa pelo GPS. O tempo pode mudar."}
                      </p>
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
                                {!!p.atraso_simulado_min &&
                                  ` · +${p.atraso_simulado_min} min simulados`}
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
            {tab === "pontos" && (
              <PontosPassageiro
                stopId={stopId}
                onSelect={(p) => {
                  if (p.stop_id === stopId) changeTab("chegadas");
                  else router.push(`/p/${encodeURIComponent(p.stop_id)}`);
                }}
              />
            )}
            <div hidden={tab !== "lembretes"}>
              <LembretesPassageiro
                stopId={stopId}
                agora={data.relogio.agora}
                agenda={agenda}
              />
            </div>
            <div hidden={tab !== "trajeto"}>
              <ChatPassageiro
                key={`${stopId}-${data.relogio.rodada}`}
                stopId={stopId}
              />
            </div>
            <footer className="rider-footer">
              <p>
                GPS real em replay. Cartão e embarques são dados sintéticos, sem
                integração com o Jaé.
              </p>
              <Link href={`/totem/${stopId}`}>
                Ver Ponto Vivo
                <Icon name="arrow" size={14} />
              </Link>
            </footer>
          </>
        )}
      </main>
      <nav className="rider-nav" aria-label="Navegação do passageiro">
        <button
          aria-current={
            tab === "chegadas" || tab === "avisos" ? "page" : undefined
          }
          onClick={() => changeTab("chegadas")}
        >
          <Icon name="bus" />
          Meu ponto
          {data && data.avisos.length > 0 && (
            <span className="rider-unread">{data.avisos.length}</span>
          )}
        </button>
        <button
          aria-current={tab === "pontos" ? "page" : undefined}
          onClick={() => changeTab("pontos")}
          aria-label="Estações/pontos"
        >
          <Icon name="pin" />
          <span>
            Estações/
            <wbr />
            pontos
          </span>
        </button>
        <button
          aria-current={tab === "lembretes" ? "page" : undefined}
          onClick={() => changeTab("lembretes")}
        >
          <Icon name="bell" />
          Lembretes
          {!!agenda.pendentes.length && (
            <span className="rider-unread">{agenda.pendentes.length}</span>
          )}
        </button>
        <button
          aria-current={tab === "trajeto" ? "page" : undefined}
          onClick={() => changeTab("trajeto")}
        >
          <Icon name="route" />
          Trajeto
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
