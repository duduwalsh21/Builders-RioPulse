"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDemo } from "../demo";
import { PERFIS_DEMO, PONTO_DEMO, type PapelDemo } from "@/lib/demo/perfis";
import { api, Marca } from "../ui";
import { Tema } from "../tema";
import { Icon } from "../icones";
export default function LoginDemo() {
  const router = useRouter(),
    { refresh } = useDemo();
  const [papel, setPapel] = useState<PapelDemo>("passageiro"),
    [email, setEmail] = useState<string>(PERFIS_DEMO.passageiro.email),
    [senha, setSenha] = useState<string>(PERFIS_DEMO.passageiro.senha),
    [busy, setBusy] = useState(false),
    [erro, setErro] = useState("");
  function escolher(p: PapelDemo) {
    setPapel(p);
    setEmail(PERFIS_DEMO[p].email);
    setSenha(PERFIS_DEMO[p].senha);
    setErro("");
  }
  async function entrar() {
    setBusy(true);
    setErro("");
    try {
      const result = await api<{ destino: string }>("/api/sessao", {
        email,
        senha,
      });
      refresh();
      router.replace(result.destino);
      router.refresh();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-demo">
      <header>
        <Marca />
        <Tema />
      </header>
      <main className="login-layout">
        <div className="login-intro">
          <h1>Entre na demonstração</h1>
          <p>
            Experimente a mobilidade do Rio pelos olhos de quem espera o ônibus
            e de quem acompanha a operação.
          </p>
          <div className="login-purpose">
            <Icon name={papel === "passageiro" ? "phone" : "grid"} size={28} />
            <div>
              <h2>
                {papel === "passageiro"
                  ? "Seu próximo ônibus, mais perto"
                  : "Da ocorrência ao aviso no ponto"}
              </h2>
              <p>
                {papel === "passageiro"
                  ? "Veja chegadas, encontre um trajeto e acompanhe os avisos aprovados para Botafogo."
                  : "Simule atrasos, revise evidências e decida o que será mostrado no Ponto Vivo."}
              </p>
            </div>
          </div>
          <p className="login-disclosure">
            Ambiente de teste. Perfis, senhas e incidentes simulados são
            fictícios. Não use credenciais pessoais.
          </p>
        </div>
        <section className="login-form-panel" aria-labelledby="login-title">
          <h2 id="login-title">Escolha seu perfil</h2>
          <div
            className="login-roles"
            role="group"
            aria-label="Perfil de demonstração"
          >
            {(Object.keys(PERFIS_DEMO) as PapelDemo[]).map((p) => (
              <button
                key={p}
                aria-pressed={papel === p}
                disabled={busy}
                onClick={() => escolher(p)}
              >
                <Icon name={p === "passageiro" ? "phone" : "grid"} />
                {PERFIS_DEMO[p].titulo}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void entrar();
            }}
          >
            <label htmlFor="login-email">E-mail de demonstração</label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={busy}
            />
            <label htmlFor="login-senha">Senha</label>
            <input
              id="login-senha"
              type="password"
              autoComplete="current-password"
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              disabled={busy}
            />
            <p className="small muted">
              Conta: {PERFIS_DEMO[papel].email}
              <br />
              Senha de teste: <strong>demo123</strong>
            </p>
            {erro && (
              <p role="alert" className="feedback error">
                {erro}
              </p>
            )}
            <button className="primary login-submit" disabled={busy}>
              {busy
                ? "Entrando…"
                : `Entrar como ${PERFIS_DEMO[papel].titulo.toLowerCase()}`}
              <Icon name="arrow" size={18} />
            </button>
          </form>
          <Link className="login-public" href={`/totem/${PONTO_DEMO}`}>
            <Icon name="screen" />
            Ver o Ponto Vivo
            <Icon name="arrow" size={16} />
          </Link>
          <p className="small muted">
            O painel do ponto é público e pode ser aberto sem login.
          </p>
        </section>
      </main>
    </div>
  );
}
