"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDemo } from "./demo";
export default function PerfilDemo() {
  const { data, refresh } = useDemo();
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (!data?.login_demo_ativo) return null;
  const p = data.perfil_demo;
  async function sair() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/sessao", { method: "DELETE" });
      if (!r.ok) throw new Error("Não foi possível sair. Tente novamente.");
      refresh();
      router.replace("/login");
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="demo-profile">
      {p ? (
        <>
          <span>
            <strong>{p.nome}</strong> ·{" "}
            {p.papel === "prefeitura" ? "Prefeitura" : "Passageiro"} de
            demonstração
          </span>
          <button className="quiet" disabled={busy} onClick={sair}>
            {busy ? "Saindo…" : "Trocar perfil"}
          </button>
        </>
      ) : (
        <Link href="/login">Entrar na demonstração</Link>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
