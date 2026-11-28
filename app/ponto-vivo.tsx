"use client";
import Link from "next/link";
import { Tema } from "./tema";
import { hora } from "./ui";
import { Icon } from "./icones";
import { montarPainelPonto } from "@/lib/transporte/painel-ponto";
import {
  AtualizacaoPonto,
  AvisoPublico,
  FalhaPonto,
  minutosChegada,
  usePonto,
} from "./ponto-ui";

export default function PontoVivo({ stopId }: { stopId: string }) {
  const { data, error, retry } = usePonto(stopId);
  const painel = data
    ? (data.painel ??
      montarPainelPonto({
        stopId,
        agora: data.relogio.agora,
        previsoes: data.chegadas,
        rede: null,
      }))
    : null;
  return (
    <div className="point-screen">
      <header className="point-screen-header">
        <Link href={`/totem/${stopId}`} className="point-brand">
          <Icon name="pin" size={26} />
          <strong>Ponto Vivo</strong>
        </Link>
        <span>Informação para quem espera.</span>
        <Tema />
      </header>
      <main className="point-screen-main">
        {error && <FalhaPonto error={error} retry={retry} />}
        {!data && !error && (
          <p className="empty" role="status">
            Consultando o ponto…
          </p>
        )}
        {data && painel && (
          <>
            <div className="point-screen-title">
              <div>
                <h1>{data.ponto!.nome}</h1>
                <p>Todas as linhas com chegada estimada nesta janela.</p>
              </div>
              <div className="point-clock">
                <strong>{hora(data.relogio.agora).slice(0, 5)}</strong>
                <span>Demonstração · 21 nov 2026</span>
                <small>Horário simulado do Rio</small>
              </div>
            </div>
            {!!painel.alertas_simulados.length && (
              <section
                className="point-notices"
                aria-label="Alertas de demonstração"
                aria-live="polite"
              >
                {painel.alertas_simulados.map((a) => (
                  <article className="notice-public point-incident" key={a.id}>
                    <div className="notice-symbol">
                      <Icon name="alert" size={24} />
                    </div>
                    <div>
                      <h2>
                        {a.titulo} · linha {a.servico}
                      </h2>
                      <p className="notice-text">
                        {a.veiculo_alvo
                          ? "Um ônibus desta linha pode atrasar"
                          : "Esta linha pode atrasar"}{" "}
                        cerca de <strong>{a.atraso_min} min</strong>. A previsão
                        de chegada inclui esse atraso.
                      </p>
                      {a.proxima_chegada && a.proxima_chegada > painel.ate && (
                        <p className="notice-text">
                          Próxima previsão afetada: em{" "}
                          <strong>
                            {minutosChegada(
                              a.proxima_chegada,
                              data.relogio.agora,
                            )}{" "}
                            min
                          </strong>
                          , fora da janela abaixo.
                        </p>
                      )}
                      <p className="notice-meta">
                        Cenário de demonstração · válido até{" "}
                        {hora(a.valido_ate).slice(0, 5)}.
                      </p>
                    </div>
                  </article>
                ))}
              </section>
            )}
            {!!data.avisos.length && (
              <section className="point-notices" aria-label="Avisos publicados">
                {data.avisos.map((a) => (
                  <AvisoPublico
                    key={a.id}
                    texto={a.texto}
                    servico={a.servico}
                    validoAte={a.valido_ate}
                    sintetico={a.origem !== "real"}
                  />
                ))}
              </section>
            )}
            <div className="point-window-title">
              <h2>Próximos {painel.janela_min} minutos</h2>
              <p>
                {hora(painel.de).slice(0, 5)}–{hora(painel.ate).slice(0, 5)}
                {" · "}
                {painel.linhas.length}{" "}
                {painel.linhas.length === 1 ? "linha" : "linhas"}
                {" · "}
                {painel.chegadas.length}{" "}
                {painel.chegadas.length === 1
                  ? "chegada estimada"
                  : "chegadas estimadas"}
              </p>
            </div>
            <p className="point-arrivals-legend">
              ≈ Estimativa pela frequência GTFS, sem GPS. Os horários podem
              variar.
            </p>
            {!painel.cadastro_disponivel && (
              <p className="point-coverage-note" role="status">
                Cadastro municipal indisponível. Exibindo apenas previsões com
                GPS.
              </p>
            )}
            {painel.chegadas.length ? (
              <table className="point-arrivals">
                <caption className="sr-only">
                  Todas as chegadas estimadas neste ponto nos próximos 20
                  minutos
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Linha</th>
                    <th scope="col">Destino</th>
                    <th scope="col">Chegada</th>
                  </tr>
                </thead>
                <tbody>
                  {painel.chegadas.map((p) => (
                    <tr key={p.id} data-fonte={p.fonte}>
                      <td>
                        <span className="point-line">{p.servico}</span>
                      </td>
                      <td>
                        <strong>{p.destino}</strong>
                        <small>
                          {p.fonte === "gps"
                            ? "GPS do replay"
                            : "GTFS · sem GPS"}
                        </small>
                        {!!p.atraso_simulado_min && (
                          <small className="simulated-arrival">
                            +{p.atraso_simulado_min} min · atraso simulado
                          </small>
                        )}
                      </td>
                      <td>
                        <strong className="point-minutes">
                          {p.fonte === "frequencia_gtfs" && (
                            <span aria-label="aproximadamente">≈ </span>
                          )}
                          {minutosChegada(
                            p.chegada_prevista,
                            data.relogio.agora,
                          )}
                          <small> min</small>
                        </strong>
                        <small
                          className="point-arrival-time"
                          aria-label={`${p.fonte === "frequencia_gtfs" ? "Por volta de" : "Às"} ${hora(p.chegada_prevista).slice(0, 5)}`}
                        >
                          {p.fonte === "frequencia_gtfs" ? "≈" : "Às"}{" "}
                          {hora(p.chegada_prevista).slice(0, 5)}
                        </small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="public-empty">
                <Icon name="bus" size={30} />
                <h2>Sem chegadas previstas nos próximos 20 minutos</h2>
                <p>
                  Novas previsões aparecerão aqui quando entrarem nesta janela.
                  Isso não significa ausência de ônibus.
                </p>
              </div>
            )}
            <AtualizacaoPonto data={data} />
            <footer className="point-screen-footer">
              <div>
                <strong>Rio Pulse · Ponto Vivo</strong>
                <p>
                  GPS e histórico quando disponíveis; nas demais linhas,
                  aproximações pela frequência do cadastro municipal GTFS.
                </p>
                <p>
                  GPS real em replay. Dados de embarques sintéticos, sem
                  integração com o Jaé.
                </p>
              </div>
              <Link href={`/p/${stopId}`} className="public-link">
                <Icon name="phone" size={19} />
                Acompanhar no celular
                <Icon name="arrow" size={16} />
              </Link>
            </footer>
          </>
        )}
      </main>
    </div>
  );
}
