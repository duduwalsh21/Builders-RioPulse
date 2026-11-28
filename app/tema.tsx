"use client";
import { useSyncExternalStore } from "react";

const key = "rio-pulse-tema";
function subscribe(callback: () => void) {
  const sync = (event: StorageEvent) => {
    if (event.key !== key) return;
    document.documentElement.classList.toggle(
      "dark",
      event.newValue === "dark",
    );
    callback();
  };
  window.addEventListener("rio-theme", callback);
  window.addEventListener("storage", sync);
  return () => {
    window.removeEventListener("rio-theme", callback);
    window.removeEventListener("storage", sync);
  };
}
export function Tema() {
  const dark = useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
  function toggle() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(key, next ? "dark" : "light");
    } catch {
      /* A troca continua funcionando sem armazenamento. */
    }
    window.dispatchEvent(new Event("rio-theme"));
  }
  return (
    <button
      className="theme-toggle"
      onClick={toggle}
      aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
          </>
        ) : (
          <path d="M20.6 13A8.8 8.8 0 0 1 11 3.4 8.8 8.8 0 1 0 20.6 13Z" />
        )}
      </svg>
      <span>{dark ? "Tema claro" : "Tema escuro"}</span>
    </button>
  );
}
