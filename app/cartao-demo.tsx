"use client";
import Link from "next/link";
import { useState } from "react";
import { useDemo } from "./demo";
import { api, hora, useDados } from "./ui";
import { Icon } from "./icones";

export default function CartaoDemo() {
  const { token, authorized: operadorAutorizado, data: demo } = useDemo();
  const authorized = operadorAutorizado || !!demo?.perfil_demo;
  const [version, setVersion] = useState(0),
    [checked, setChecked] = useState(false),
    [busy, setBusy] = useState(false),
    [failure, setFailure] = useState("");
  const { data, error } = useDados<{
    nome: string;
    consentido: boolean;
    cartao: string;
    ultima_validacao: { ocorrido_em: number; veiculo: string } | null;
  }>("/api/cartao-demo", version);
  async function consent(consentir: boolean) {
    setBusy(true);
    setFailure("");
    try {
      await api("/api/cartao-demo", { consentir }, token);
      setChecked(false);
      setVersion((v) => v + 1);
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="rider-card-section" aria-labelledby="card-title">
      <h2 id="card-title">Meu cartão</h2>
      <p className="muted">Perfil fictício para experimentar a demonstração.</p>
      <div className="rider-card">
        <div>
          <Icon name="card" size={28} />
          <span>Cartão de demonstração</span>
        </div>
        <strong>Eduardo</strong>
        <span>{data?.cartao ?? "DEMO ••• 483"}</span>
        <div>
          <span>
            Linha habitual <b>483</b> · Botafogo
          </span>
          <span>{data?.consentido ? "Vinculado" : "Sem vínculo"}</span>
        </div>
      </div>
      <h3>Eduardo, passageiro de demonstração</h3>
      <p className="muted">
        Este cartão é fictício. Não acessamos seu cartão real nem dados do Jaé.
        O vínculo é compartilhado apenas nesta demonstração.
      </p>
      {(failure || error) && (
        <p className="feedback error" role="alert">
          {failure || error}
        </p>
      )}
      {!data && !error && <p role="status">Consultando vínculo…</p>}
      {data && (
        <div className="card-consent">
          {data.consentido ? (
            <>
              <div className="consent-state">
                <Icon name="check" />
                <strong>Vínculo autorizado</strong>
              </div>
              <p>
                {data.ultima_validacao
                  ? `Último embarque simulado: ${hora(data.ultima_validacao.ocorrido_em)}, veículo ${data.ultima_validacao.veiculo}.`
                  : "Nenhum embarque deste cartão nos últimos 15 minutos do replay."}
              </p>
              <button
                disabled={busy || !authorized}
                onClick={() => consent(false)}
              >
                {busy ? "Salvando…" : "Revogar vínculo"}
              </button>
            </>
          ) : (
            <>
              <h3>Vincular cartão com consentimento</h3>
              <p>
                Com o vínculo, você pode consultar o embarque simulado mais
                recente de Eduardo.
              </p>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                />
                Autorizo o vínculo deste cartão fictício ao perfil de Eduardo
                apenas nesta demonstração.
              </label>
              <button
                className="primary"
                disabled={!checked || busy || !authorized}
                onClick={() => consent(true)}
              >
                {busy ? "Salvando…" : "Confirmar vínculo fictício"}
              </button>
            </>
          )}
          {!authorized && (
            <p className="small muted">
              Entre com o perfil de demonstração para vincular o cartão.{" "}
              <Link href="/login">Entrar</Link>.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
