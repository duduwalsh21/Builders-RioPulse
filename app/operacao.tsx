"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Tema } from "./tema";
import { hora, Marca, nomes, useDados } from "./ui";
import { Icon, type IconName } from "./icones";
import { useDemo, type Dashboard } from "./demo";
import Mapa from "./mapa";
import Detalhe from "./detalhe-evento";
import PreviaPublica from "./previa-publica";
import CenariosDemo from "./cenarios-demo";
import PerfilDemo from "./perfil-demo";

const BOTAFOGO = "2020O00082C0";
type Section =
  | "overview"
  | "map"
  | "events"
  | "lines"
  | "vehicles"
  | "stops"
  | "public"
  | "scenarios";
const navigation: { id: Section; name: string; icon: IconName }[] = [
  { id: "overview", name: "Visão geral", icon: "grid" },
  { id: "map", name: "Mapa operacional", icon: "map" },
  { id: "events", name: "Ocorrências", icon: "alert" },
  { id: "scenarios", name: "Cenários da demo", icon: "play" },
  { id: "lines", name: "Linhas", icon: "route" },
  { id: "vehicles", name: "Veículos", icon: "bus" },
  { id: "stops", name: "Pontos", icon: "pin" },
  { id: "public", name: "Ponto Vivo", icon: "screen" },
];
export default function Operacao() {
  const { data, error, token, authorized, refresh, action, access } = useDemo();
  const [section, setSection] = useState<Section>("overview"),
    [line, setLine] = useState("");
  const [query, setQuery] = useState(""),
    [stop, setStop] = useState(""),
    [all, setAll] = useState(false);
  const [attention, setAttention] = useState(false),
    [selected, setSelected] = useState<{ id: number; rodada: string } | null>(
      null,
    );
  const drawer = useRef<HTMLDialogElement>(null);
  const { data: eventData } = useDados<Pick<Dashboard, "eventos">>(
    `/api/eventos${stop ? `?stop_id=${encodeURIComponent(stop)}` : ""}`,
    0,
    2000,
  );
  const term = query.trim().toLowerCase();
  const matches = (...values: (string | null | undefined)[]) =>
    !term || values.some((v) => v?.toLowerCase().includes(term));
  const events = (eventData?.eventos ?? data?.eventos ?? []).filter(
    (e) =>
      (!line || e.servico === line) &&
      (all ||
        (!e.resolvido_em &&
          !["rejeitado", "encerrado_sem_aviso", "publicado"].includes(
            e.status,
          ))) &&
      matches(
        e.servico,
        e.id_veiculo,
        nomes[e.tipo],
        data?.pontos.find((p) => p.stop_id === e.stop_id)?.nome,
      ),
  );
  const vehicles = useMemo(() => {
    const search = query.trim().toLowerCase();
    return (data?.mapa ?? []).filter(
      (v) =>
        (!line || v.servico === line) &&
        (!attention || v.atencao) &&
        (!search ||
          [v.id, v.servico, v.destino].some((value) =>
            value?.toLowerCase().includes(search),
          )),
    );
  }, [data?.mapa, line, attention, query]);
  const currentStop = data?.pontos.find((p) => p.stop_id === stop) ?? null;
  const validSelection =
    selected && selected.rodada === data?.relogio.rodada ? selected : null;
  useEffect(() => {
    if (validSelection && !drawer.current?.open) drawer.current?.showModal();
    else if (!validSelection && drawer.current?.open) drawer.current?.close();
  }, [validSelection]);
  async function openEvent(id: number) {
    if (!data) return;
    if (!data.relogio.pausado && authorized) await action({ acao: "pausar" });
    setSelected({ id, rodada: data.relogio.rodada });
  }
  function focusCase() {
    setLine("483");
    setStop(BOTAFOGO);
    setSection("overview");
    setQuery("");
  }
  const title = navigation.find((n) => n.id === section)?.name ?? "Visão geral";
  const publicStop = stop || BOTAFOGO;
  return (
    <div className="application-shell">
      <aside className="app-sidebar">
        <Marca />
        <nav aria-label="Navegação principal">
          {navigation.map((item) => (
            <button
              key={item.id}
              aria-label={item.name}
              className={section === item.id ? "active" : ""}
              aria-current={section === item.id ? "page" : undefined}
              onClick={() => setSection(item.id)}
            >
              <Icon name={item.icon} />
              <span>{item.name}</span>
              {item.id === "events" && !!data?.resumo.ocorrencias_ativas && (
                <small>{data.resumo.ocorrencias_ativas}</small>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-public">
          <span>Visão do passageiro</span>
          <Link href={`/totem/${publicStop}`}>
            <Icon name="screen" />
            Painel do ponto
            <Icon name="arrow" size={15} />
          </Link>
          <Link href={`/p/${publicStop}`}>
            <Icon name="phone" />
            Abrir no celular
            <Icon name="arrow" size={15} />
          </Link>
        </div>
        <div className="sidebar-bottom">
          <span className="city-symbol">
            <Icon name="route" size={28} />
          </span>
          <div>
            <strong>Rio de Janeiro</strong>
            <span>Mobilidade urbana</span>
          </div>
        </div>
      </aside>
      <div className="application-main">
        <header className="app-topbar">
          <label className="global-search">
            <Icon name="search" size={19} />
            <span className="sr-only">Buscar linha, veículo ou ponto</span>
            <input
              type="search"
              placeholder="Buscar linha, veículo ou ponto…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="topbar-actions">
            <Tema />
            <button
              className="point-view-shortcut"
              onClick={() => setSection("public")}
            >
              <Icon name="screen" size={17} />
              Ver Ponto Vivo
            </button>
            <button
              className="primary publish-shortcut"
              onClick={() => {
                if (events[0]) void openEvent(events[0].id);
                else {
                  setAll(true);
                  setSection("events");
                }
              }}
            >
              <Icon name="alert" size={16} />
              Revisar avisos
            </button>
            <span
              className="operator-avatar"
              title={data?.perfil_demo?.nome ?? "Operador da apresentação"}
            >
              {data?.perfil_demo?.nome.slice(0, 2).toUpperCase() ?? "OP"}
            </span>
          </div>
        </header>
        <main className="dashboard-content">
          <PerfilDemo />
          <div className="dashboard-heading">
            <div>
              <h1>{title}</h1>
              <p>
                {section === "public"
                  ? "Confira o que aparece no ponto e no celular do passageiro."
                  : "Acompanhe as linhas e decida o que chega ao passageiro."}
              </p>
            </div>
            <button className="case-shortcut" onClick={focusCase}>
              <Icon name="pin" size={16} />
              483 · Botafogo
              <Icon name="arrow" size={15} />
            </button>
          </div>
          {!data && (
            <div className="empty" role="status">
              {error || "Carregando a operação…"}
            </div>
          )}
          {data && (
            <>
              {section === "scenarios" && <CenariosDemo onEvento={openEvent} />}
              {section === "overview" && (
                <div className="scenario-entry">
                  <div>
                    <strong>Acidente, trânsito ou pane?</strong>
                    <p>
                      Experimente um atraso com dados mockados e revise o aviso
                      antes de publicar.
                    </p>
                  </div>
                  <button onClick={() => setSection("scenarios")}>
                    <Icon name="play" size={16} />
                    Abrir cenários da demo
                  </button>
                </div>
              )}
              {section === "public" && (
                <PreviaPublica
                  stopId={publicStop}
                  pontos={data.pontos}
                  onStop={setStop}
                />
              )}
              {(section === "overview" || section === "map") && (
                <>
                  {section === "overview" && (
                    <div className="metrics-grid">
                      <Metric
                        label="Veículos no mapa"
                        value={data.resumo.veiculos_recentes}
                        detail="Com posição nos últimos 5 min"
                        icon="bus"
                      />
                      <Metric
                        label="Ocorrências em aberto"
                        value={data.resumo.ocorrencias_ativas}
                        detail="Sinais por ponto e veículo"
                        icon="alert"
                        tone="attention"
                      />
                      <Metric
                        label="Linhas monitoradas"
                        value={data.resumo.linhas}
                        detail="Cobertura desta operação"
                        icon="route"
                      />
                      <Metric
                        label="Linhas sem ocorrências"
                        value={`${data.resumo.linhas_sem_ocorrencias} / ${data.resumo.linhas}`}
                        detail="Neste momento da operação"
                        icon="check"
                      />
                    </div>
                  )}
                  <div className="boarding-strip">
                    <span className="boarding-label">
                      <Icon name="card" size={18} />
                      <strong>Embarques</strong>
                      <span className="synthetic-label">Simulados</span>
                    </span>
                    <div
                      className="boarding-items"
                      tabIndex={0}
                      aria-label="Últimos embarques simulados"
                    >
                      {data.movimentacoes.length ? (
                        data.movimentacoes.map((v) => (
                          <span key={v.id}>
                            <b>{v.linha}</b>
                            <span>{v.ponto}</span>
                            <time>{hora(v.instante).slice(0, 5)}</time>
                          </span>
                        ))
                      ) : (
                        <span>
                          Nenhum embarque simulado disponível neste horário.
                        </span>
                      )}
                    </div>
                  </div>
                  <div
                    className={`map-event-grid ${section === "map" ? "map-expanded" : ""}`}
                  >
                    <section className="map-panel" aria-labelledby="map-title">
                      <div className="map-heading">
                        <div>
                          <h2 id="map-title">Mapa operacional</h2>
                          <p>
                            Rio de Janeiro · {vehicles.length} veículos em tela
                          </p>
                        </div>
                        <div className="map-filters">
                          <label>
                            <span>Linha</span>
                            <select
                              aria-label="Filtrar linha no mapa"
                              value={line}
                              onChange={(e) => {
                                setLine(e.target.value);
                                setStop("");
                              }}
                            >
                              <option value="">Todas</option>
                              {data.linhas.map((l) => (
                                <option key={l.servico} value={l.servico}>
                                  {l.servico}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            <span>Exibir</span>
                            <select
                              aria-label="Filtrar situação no mapa"
                              value={attention ? "attention" : "all"}
                              onChange={(e) =>
                                setAttention(e.target.value === "attention")
                              }
                            >
                              <option value="all">Todos</option>
                              <option value="attention">Com ocorrência</option>
                            </select>
                          </label>
                        </div>
                      </div>
                      <Mapa
                        vehicles={vehicles}
                        line={line}
                        stop={currentStop}
                        onLine={setLine}
                      />
                      <div className="map-caption">
                        <span>
                          Posições recebidas até{" "}
                          {hora(data.relogio.processado_ate)}
                        </span>
                        <button
                          onClick={() =>
                            setSection(section === "map" ? "overview" : "map")
                          }
                        >
                          <Icon name="expand" size={15} />
                          {section === "map" ? "Visão geral" : "Ampliar mapa"}
                        </button>
                      </div>
                    </section>
                    {section === "overview" && (
                      <EventQueue
                        events={events}
                        points={data.pontos}
                        all={all}
                        setAll={setAll}
                        stop={stop}
                        clearStop={() => setStop("")}
                        open={openEvent}
                      />
                    )}
                  </div>
                </>
              )}
              {section === "events" && (
                <EventQueue
                  events={events}
                  points={data.pontos}
                  all={all}
                  setAll={setAll}
                  stop={stop}
                  clearStop={() => setStop("")}
                  open={openEvent}
                  full
                />
              )}
              {section === "lines" && (
                <section className="data-panel">
                  <h2>Linhas acompanhadas</h2>
                  <div className="data-table-wrap">
                    <table className="dashboard-table">
                      <thead>
                        <tr>
                          <th>Linha</th>
                          <th>Veículos com posição recente</th>
                          <th>Ocorrências em aberto</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {data.linhas
                          .filter((l) => matches(l.servico))
                          .map((l) => (
                            <tr key={l.servico}>
                              <td>
                                <span className="line-number">{l.servico}</span>
                              </td>
                              <td>{l.veiculos}</td>
                              <td>{l.ocorrencias}</td>
                              <td>
                                <button
                                  onClick={() => {
                                    setLine(l.servico);
                                    setStop("");
                                    setSection("map");
                                  }}
                                >
                                  Ver no mapa
                                  <Icon name="arrow" size={15} />
                                </button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
              {section === "vehicles" && (
                <section className="data-panel">
                  <h2>Veículos com posição recente</h2>
                  <div className="data-table-wrap">
                    <table className="dashboard-table">
                      <thead>
                        <tr>
                          <th>Veículo</th>
                          <th>Linha</th>
                          <th>Destino</th>
                          <th>Última posição</th>
                          <th>Situação</th>
                        </tr>
                      </thead>
                      <tbody>
                        {vehicles.map((v) => (
                          <tr key={v.id}>
                            <td>{v.id}</td>
                            <td>{v.servico}</td>
                            <td>{v.destino}</td>
                            <td>{hora(v.instante)}</td>
                            <td>
                              <span
                                className={`badge ${v.atencao ? "amber" : ""}`}
                              >
                                {v.atencao ? "Com ocorrência" : "GPS recebido"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!vehicles.length && (
                      <p className="empty">Nenhum veículo encontrado.</p>
                    )}
                  </div>
                </section>
              )}
              {section === "stops" && (
                <section className="data-panel">
                  <h2>Pontos de ônibus</h2>
                  <div className="stop-directory">
                    {data.pontos
                      .filter((p) => matches(p.nome, p.stop_id))
                      .map((p) => (
                        <div key={p.stop_id}>
                          <Icon name="pin" size={18} />
                          <span>{p.nome}</span>
                          <button
                            onClick={() => {
                              setStop(p.stop_id);
                              setLine("");
                              setSection("overview");
                            }}
                          >
                            Ver no mapa
                          </button>
                          <button
                            onClick={() => {
                              setStop(p.stop_id);
                              setSection("public");
                            }}
                          >
                            Ver Ponto Vivo
                            <Icon name="arrow" size={14} />
                          </button>
                        </div>
                      ))}
                  </div>
                </section>
              )}
              <footer className="dashboard-footer">
                <span>
                  <span className="connection-dot" />
                  GPS da Prefeitura · cinco linhas acompanhadas
                </span>
                <span>Embarques simulados · sem integração com o Jaé</span>
              </footer>
            </>
          )}
        </main>
      </div>
      <dialog
        ref={drawer}
        className="event-drawer"
        aria-label="Revisão de ocorrência"
        onCancel={() => setSelected(null)}
        onClose={() => setSelected(null)}
      >
        <div className="drawer-heading">
          <span>
            <Icon name="alert" size={18} />
            Revisar ocorrência
          </span>
          <button
            aria-label="Fechar ocorrência"
            onClick={() => setSelected(null)}
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="drawer-content">
          {validSelection && data && (
            <>
              <p className="review-paused">
                <Icon name="pause" size={14} />
                {data.relogio.pausado
                  ? "Reprodução pausada para sua análise."
                  : "Pause a demonstração para revisar com calma."}
              </p>
              {!authorized && (
                <button
                  onClick={() => {
                    setSelected(null);
                    access();
                  }}
                >
                  Entrar como apresentador
                </button>
              )}
              <Detalhe
                key={`${validSelection.rodada}-${validSelection.id}`}
                id={validSelection.id}
                token={token}
                authorized={authorized}
                enabledIA={data.ia_configurada}
                refresh={refresh}
                onPreview={(point) => {
                  setStop(point);
                  setSection("public");
                  setSelected(null);
                }}
              />
            </>
          )}
        </div>
      </dialog>
    </div>
  );
}
function Metric({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: number | string;
  detail: string;
  icon: IconName;
  tone?: string;
}) {
  return (
    <div className={`metric ${tone ?? ""}`}>
      <div>
        <span>{label}</span>
        <Icon name={icon} size={19} />
      </div>
      <strong>{value}</strong>
      <p>{detail}</p>
    </div>
  );
}
function EventQueue({
  events,
  points,
  all,
  setAll,
  stop,
  clearStop,
  open,
  full = false,
}: {
  events: Dashboard["eventos"];
  points: Dashboard["pontos"];
  all: boolean;
  setAll: (v: boolean) => void;
  stop: string;
  clearStop: () => void;
  open: (id: number) => void;
  full?: boolean;
}) {
  return (
    <section
      className={`queue-panel ${full ? "queue-full" : ""}`}
      aria-labelledby="queue-title"
    >
      <div className="queue-heading">
        <div>
          <h2 id="queue-title">Fila de ocorrências</h2>
          <p>
            {stop
              ? points.find((p) => p.stop_id === stop)?.nome
              : "Acompanhe e revise os sinais"}
          </p>
        </div>
        <span className="queue-count">{events.length}</span>
      </div>
      <div className="queue-filters">
        <label className="checkbox">
          <input
            type="checkbox"
            checked={all}
            onChange={(e) => setAll(e.target.checked)}
          />
          Incluir resolvidas e decididas
        </label>
        {stop && <button onClick={clearStop}>Todos os pontos</button>}
      </div>
      {events.length ? (
        <ul className="queue-events">
          {events.map((e) => (
            <li key={e.id}>
              <button className="queue-event" onClick={() => open(e.id)}>
                <span
                  className={`event-dot ${e.status === "publicado" ? "published" : ""}`}
                />
                <span className="queue-event-copy">
                  <strong>
                    {nomes[e.tipo]}
                    {e.servico ? ` · ${e.servico}` : ""}
                  </strong>
                  <span>
                    {points.find((p) => p.stop_id === e.stop_id)?.nome ??
                      e.id_veiculo ??
                      "Ao longo do trajeto"}
                  </span>
                  <small>
                    <time>{hora(e.detectado_em).slice(0, 5)}</time> ·{" "}
                    {nomes[e.status]}
                    {e.origem !== "real" ? " · simulação" : ""}
                  </small>
                </span>
                <Icon name="chevron" size={16} />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="queue-empty">
          <Icon name="check" size={28} />
          <h3>Nenhuma ocorrência neste filtro</h3>
          <p>Os sinais aparecem conforme os ônibus avançam.</p>
        </div>
      )}
      <div className="queue-note">
        Selecione uma ocorrência para revisar. A publicação depende da sua
        decisão.
      </div>
    </section>
  );
}
