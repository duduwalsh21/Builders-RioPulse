"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { DadosAgenda } from "@/lib/lembretes/agenda";
import type { ConsultaPontos, PontoCatalogo } from "@/lib/transporte/pontos";
import { api, hora, useDados } from "./ui";
import { Icon } from "./icones";
import { BuscaPontos } from "./pontos-passageiro";
import { useDemo } from "./demo";

export function useAgendaPassageiro() {
  const [version, setVersion] = useState(0);
  const result = useDados<DadosAgenda>("/api/lembretes/agenda", version, 4000);
  const seen = useRef(new Set<number>());
  const [browserError, setBrowserError] = useState("");
  const pendentes =
    result.data?.notificacoes.filter(
      (n) => !n.lido_em && n.chegada_prevista > result.data!.agora,
    ) ?? [];
  useEffect(() => {
    if (
      !result.data ||
      typeof Notification === "undefined" ||
      Notification.permission !== "granted"
    )
      return;
    const agora = result.data.agora;
    for (const n of result.data.notificacoes) {
      if (n.lido_em || n.chegada_prevista <= agora || seen.current.has(n.id))
        continue;
      const key = `rio-lembrete-aviso:${n.id}`;
      try {
        if (localStorage.getItem(key)) {
          seen.current.add(n.id);
          continue;
        }
      } catch {
        /* memória da aba continua disponível */
      }
      seen.current.add(n.id);
      void (async () => {
        try {
          const registration =
            await navigator.serviceWorker.register("/lembretes-sw.js");
          const ready = await navigator.serviceWorker.ready;
          await (registration.active ? registration : ready).showNotification(
            `Linha ${n.servico} · seu lembrete`,
            {
              body: `${n.ponto}: chegada ${n.fonte === "frequencia_gtfs" ? "aproximada " : ""}às ${hora(n.chegada_prevista).slice(0, 5)} do replay. Aviso de ${n.antecedencia_min} min.`,
              tag: key,
              data: {
                url: `/p/${encodeURIComponent(n.stop_id)}?aba=lembretes`,
              },
            },
          );
          try {
            localStorage.setItem(key, "1");
          } catch {
            /* sem armazenamento, evita repetição nesta aba */
          }
        } catch {
          setBrowserError(
            "O navegador não conseguiu exibir a notificação. O aviso continua disponível nesta tela.",
          );
        }
      })();
    }
  }, [result.data]);
  return {
    ...result,
    pendentes,
    browserError,
    refresh: () => setVersion((v) => v + 1),
  };
}
export type ControleAgenda = ReturnType<typeof useAgendaPassageiro>;

export default function LembretesPassageiro({
  stopId,
  agora,
  agenda,
}: {
  stopId: string;
  agora: number;
  agenda: ControleAgenda;
}) {
  const { data: demo, token, authorized } = useDemo();
  const podeSalvar = authorized || !!demo?.perfil_demo;
  const { data: catalogo } = useDados<ConsultaPontos>(
    `/api/pontos?selecionado=${encodeURIComponent(stopId)}`,
    0,
    0,
  );
  const [escolhido, setEscolhido] = useState<PontoCatalogo | null>(null);
  const ponto = escolhido ?? catalogo?.selecionado ?? null;
  const [trocar, setTrocar] = useState(false);
  const [linhas, setLinhas] = useState<string[]>([]);
  const [horario, setHorario] = useState(() =>
    hora(agora + 30 * 60_000).slice(0, 5),
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  const [permission, setPermission] = useState("");
  async function salvar() {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await api(
        "/api/lembretes/agenda",
        { acao: "criar", stop_id: ponto!.stop_id, linhas, horario },
        token,
      );
      agenda.refresh();
      setSuccess(
        "Lembrete diário salvo. Vamos avisar com 30 e 15 minutos de antecedência.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function alterar(body: unknown) {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await api("/api/lembretes/agenda", body, token);
      agenda.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function permitir() {
    if (
      !("Notification" in window) ||
      !("serviceWorker" in navigator) ||
      !window.isSecureContext
    ) {
      setPermission(
        "Este navegador não oferece notificações aqui. Os lembretes continuam aparecendo na tela.",
      );
      return;
    }
    try {
      const consent = await Notification.requestPermission();
      if (consent === "granted") {
        await navigator.serviceWorker.register("/lembretes-sw.js");
        setPermission(
          "Notificações do navegador ativadas. Mantenha o app aberto para acompanhar as chegadas.",
        );
        agenda.refresh();
      } else
        setPermission(
          "Permissão não concedida. Você ainda receberá os avisos dentro do app.",
        );
    } catch {
      setPermission(
        "Não foi possível ativar as notificações. Os avisos dentro do app continuam disponíveis.",
      );
    }
  }
  return (
    <section className="rider-reminders" aria-labelledby="reminders-title">
      <h1 id="reminders-title">Lembretes</h1>
      <p className="muted">
        Seu ônibus, seu ponto, seu horário. Receba avisos todos os dias,{" "}
        <strong>30 e 15 minutos antes</strong> da chegada estimada.
      </p>
      <div className="reminder-delivery">
        <Icon name="bell" size={20} />
        <div>
          <p>Os avisos aparecem enquanto o app estiver aberto.</p>
          <button type="button" onClick={permitir}>
            Ativar notificações do navegador
          </button>
        </div>
      </div>
      {(permission || agenda.browserError) && (
        <p className="small muted" role="status">
          {permission || agenda.browserError}
        </p>
      )}
      {!podeSalvar && (
        <p className="feedback">
          Entre com seu perfil de demonstração para salvar lembretes.{" "}
          <Link href="/login">Entrar</Link>
        </p>
      )}
      {(error || (podeSalvar && agenda.error)) && (
        <p className="feedback error" role="alert">
          {error || agenda.error}{" "}
          <button type="button" onClick={agenda.refresh}>
            Atualizar lembretes
          </button>
        </p>
      )}
      {success && (
        <p className="feedback success" role="status">
          {success}
        </p>
      )}
      <form
        className="reminder-form"
        onSubmit={(e) => {
          e.preventDefault();
          void salvar();
        }}
      >
        <h2>Novo lembrete diário</h2>
        <fieldset>
          <legend>Ponto de embarque</legend>
          <div className="reminder-stop">
            <Icon name="pin" />
            <div>
              <strong>{ponto?.nome ?? "Carregando ponto…"}</strong>
              <small>{ponto?.stop_id}</small>
            </div>
            <button
              type="button"
              onClick={() => setTrocar((v) => !v)}
              aria-expanded={trocar}
            >
              {trocar ? "Fechar busca" : "Trocar"}
            </button>
          </div>
          {trocar && (
            <BuscaPontos
              compact
              selecionado={ponto?.stop_id ?? stopId}
              onSelect={(p) => {
                setEscolhido(p);
                setLinhas([]);
                setTrocar(false);
                setSuccess("");
              }}
            />
          )}
        </fieldset>
        <fieldset>
          <legend>Quais ônibus você quer acompanhar?</legend>
          <div className="reminder-line-options">
            {ponto?.linhas.map((l) => (
              <label className="checkbox" key={l.linha}>
                <input
                  type="checkbox"
                  checked={linhas.includes(l.linha)}
                  onChange={(e) =>
                    setLinhas((current) =>
                      e.target.checked
                        ? [...current, l.linha]
                        : current.filter((v) => v !== l.linha),
                    )
                  }
                  disabled={!linhas.includes(l.linha) && linhas.length >= 12}
                />
                <span>
                  <strong>{l.linha}</strong>
                  <small>{l.destinos.join(" / ")}</small>
                </span>
              </label>
            ))}
          </div>
          {ponto && !ponto.linhas.length && (
            <p className="muted">
              Este ponto não tem linhas cadastradas. Escolha outro ponto.
            </p>
          )}
        </fieldset>
        <label>
          Horário de embarque
          <input
            type="time"
            required
            value={horario}
            onChange={(e) => setHorario(e.target.value)}
          />
        </label>
        <p className="small muted">
          Todos os dias, no horário do Rio. Acompanhamos a primeira chegada de
          cada linha a partir desse horário.
        </p>
        <p className="reminder-timing">
          <Icon name="clock" size={18} /> Avisar 30 min e 15 min antes
        </p>
        <button
          className="primary"
          disabled={busy || !podeSalvar || !ponto || !linhas.length || !horario}
        >
          {busy ? "Salvando…" : "Salvar lembrete diário"}
        </button>
        <p className="small muted">
          Nesta demonstração, os alertas seguem o relógio do replay. Sem GPS,
          usamos estimativas GTFS identificadas. Se você abrir o app depois,
          verá somente o aviso ainda útil.
        </p>
      </form>
      <section
        className="saved-reminders"
        aria-labelledby="saved-reminders-title"
      >
        <h2 id="saved-reminders-title">Meus lembretes</h2>
        {!agenda.data && podeSalvar && !agenda.error && (
          <p role="status">Carregando lembretes…</p>
        )}
        {agenda.data?.agendas.length ? (
          agenda.data.agendas.map((a) => (
            <article className="saved-reminder" key={a.id}>
              <header>
                <strong>
                  {a.horario} <span>todos os dias</span>
                </strong>
                <span className={`badge ${a.ativo ? "" : "amber"}`}>
                  {a.ativo ? "Ativo" : "Pausado"}
                </span>
              </header>
              <p>
                Linhas <strong>{a.linhas.join(", ")}</strong>
              </p>
              <p>{a.ponto}</p>
              <small>30 e 15 min antes da chegada estimada</small>
              <div>
                <button
                  disabled={busy}
                  onClick={() =>
                    alterar({ acao: "ativar", id: a.id, ativo: !a.ativo })
                  }
                >
                  {a.ativo ? "Pausar" : "Retomar"}
                </button>
                <button
                  className="quiet"
                  disabled={busy}
                  onClick={() => alterar({ acao: "remover", id: a.id })}
                >
                  Remover
                </button>
              </div>
            </article>
          ))
        ) : (
          <p className="muted">
            Nenhum lembrete salvo. Escolha o ponto, as linhas e o horário acima
            para começar.
          </p>
        )}
      </section>
      {!!agenda.data?.notificacoes.length && (
        <section
          className="reminder-history"
          aria-labelledby="reminder-history-title"
        >
          <h2 id="reminder-history-title">Avisos dos seus ônibus</h2>
          {agenda.data.notificacoes.map((n) => (
            <article className="reminder-notification" key={n.id}>
              <div>
                <Icon name="bell" />
                <h3>
                  Linha {n.servico} · aviso de {n.antecedencia_min} min
                </h3>
              </div>
              <p>{n.ponto}</p>
              <p>
                Chegada{" "}
                {n.fonte === "frequencia_gtfs" ? "aproximada " : "estimada "}às{" "}
                <strong>{hora(n.chegada_prevista).slice(0, 5)}</strong> ·{" "}
                {n.fonte === "gps" ? "GPS do replay" : "GTFS · sem GPS"}
              </p>
              <small>
                Emitido às {hora(n.disparado_em).slice(0, 5)} do replay
                {n.chegada_prevista <= agenda.data!.agora
                  ? " · horário de chegada já passou"
                  : ""}
              </small>
              {!n.lido_em && (
                <button
                  className="quiet"
                  disabled={busy}
                  onClick={() => alterar({ acao: "ler", id: n.id })}
                >
                  Marcar como lido
                </button>
              )}
            </article>
          ))}
        </section>
      )}
    </section>
  );
}
