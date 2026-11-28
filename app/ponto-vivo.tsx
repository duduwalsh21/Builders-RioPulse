"use client";
import Link from "next/link";
import { Tema } from "./tema";
import { hora } from "./ui";
import { Icon } from "./icones";
import {
  AtualizacaoPonto,
  AvisoPublico,
  FalhaPonto,
  minutosChegada,
  SemPrevisao,
  usePonto,
} from "./ponto-ui";

export default function PontoVivo({ stopId }: { stopId: string }) {
  const { data, error, retry } = usePonto(stopId);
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
        {data && (
          <>
            <div className="point-screen-title">
              <div>
                <h1>{data.ponto!.nome}</h1>
                <p>Próximos ônibus · chegada estimada</p>
              </div>
              <div className="point-clock">
                <strong>{hora(data.relogio.agora).slice(0, 5)}</strong>
                <span>Demonstração · 21 nov 2026</span>
                <small>Horário simulado do Rio</small>
              </div>
            </div>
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
            {data.chegadas.length ? (
              <table className="point-arrivals">
                <caption className="sr-only">
                  Previsões de chegada neste ponto
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Linha</th>
                    <th scope="col">Sentido</th>
                    <th scope="col">Previsão</th>
                  </tr>
                </thead>
                <tbody>
                  {data.chegadas.map((p) => (
                    <tr key={`${p.servico}-${p.id_veiculo}`}>
                      <td>
                        <span className="point-line">{p.servico}</span>
                      </td>
                      <td>
                        <strong>{p.destino}</strong>
                        <small>Às {hora(p.chegada_prevista).slice(0, 5)}</small>
                      </td>
                      <td>
                        <strong className="point-minutes">
                          {minutosChegada(
                            p.chegada_prevista,
                            data.relogio.agora,
                          )}
                          <small> min</small>
                        </strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <SemPrevisao />
            )}
            <AtualizacaoPonto data={data} />
            <footer className="point-screen-footer">
              <div>
                <strong>Rio Pulse · Ponto Vivo</strong>
                <p>
                  Previsões a partir de GPS e histórico. Os horários podem
                  variar.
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
