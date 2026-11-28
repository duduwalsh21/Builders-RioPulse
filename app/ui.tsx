"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
export function hora(value: string | number | Date | undefined | null) {
  return value
    ? new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(new Date(value))
    : "—";
}
export async function api<T>(
  url: string,
  body?: unknown,
  token?: string,
): Promise<T> {
  const r = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await r.json();
  if (!r.ok)
    throw new Error(data.erro ?? "Não foi possível carregar os dados.");
  return data;
}
export function useDados<T>(url: string, version = 0, intervalo = 4000) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [receivedAt, setReceivedAt] = useState(0);
  useEffect(() => {
    let stopped = false;
    let timeout: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const result = await api<T>(url);
        if (!stopped) {
          setData(result);
          setReceivedAt(Date.now());
          setError("");
        }
      } catch (e) {
        if (!stopped)
          setError(e instanceof Error ? e.message : "Falha de conexão.");
      } finally {
        if (!stopped && intervalo > 0) timeout = setTimeout(load, intervalo);
      }
    }
    void load();
    return () => {
      stopped = true;
      clearTimeout(timeout);
    };
  }, [url, version, intervalo]);
  return { data, error, receivedAt };
}
export const nomes: Record<string, string> = {
  acidente_simulado: "Acidente no entorno · simulado",
  lentidao_simulada: "Trânsito lento · simulado",
  pane_simulada: "Ônibus com pane · simulado",
  buraco: "Intervalo sem passagens",
  comboio: "Ônibus em comboio",
  desvio: "Possível desvio",
  sem_gps_validacoes: "Validações sem GPS",
  sem_tracado_validacoes: "Validações sem traçado",
  novo: "Para avaliar",
  em_investigacao: "Em investigação",
  aguardando_operador: "Aguarda decisão",
  publicado: "Aviso publicado",
  rejeitado: "Rejeitado",
  expirado: "Resolvido",
  encerrado_sem_aviso: "Encerrado sem aviso",
};
export function Marca() {
  return (
    <Link className="brand" href="/" aria-label="Rio Pulse, operação">
      <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
        <rect
          x="5"
          y="5"
          width="22"
          height="22"
          rx="5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M10 11h12v7H10zM10 23h2m8 0h2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>
      <span>
        Rio <strong>Pulse</strong>
      </span>
    </Link>
  );
}
