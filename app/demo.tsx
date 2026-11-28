"use client";
import {
  createContext,
  Suspense,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, hora, useDados } from "./ui";
import { Icon } from "./icones";
import type { estadoPublico } from "@/lib/motor/repository";
import type { PerfilDemo } from "@/lib/demo/perfis";

export type Dashboard = Awaited<ReturnType<typeof estadoPublico>> & {
  ia_configurada: boolean;
  demo_local: boolean;
  login_demo_ativo: boolean;
  perfil_demo: PerfilDemo | null;
  operador_autorizado: boolean;
};
type Demo = {
  data: Dashboard | null;
  error: string;
  busy: boolean;
  token: string;
  authorized: boolean;
  now: number;
  refresh: () => void;
  access: () => void;
  action: (body: unknown) => Promise<boolean>;
};
const Context = createContext<Demo | null>(null);
function subscribe(callback: () => void) {
  const timer = setInterval(callback, 250);
  return () => clearInterval(timer);
}

export function DemoProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [version, setVersion] = useState(0),
    [token, setToken] = useState("");
  const [busy, setBusy] = useState(false),
    [failure, setFailure] = useState("");
  const [options, setOptions] = useState(false),
    [reset, setReset] = useState(false);
  const { data, error, receivedAt } = useDados<Dashboard>(
    "/api/estado",
    version,
    1500,
  );
  const wall = useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / 250) * 250,
    () => 0,
  );
  const clock = data?.relogio;
  const now = clock
    ? Math.min(
        clock.fim,
        clock.agora +
          (clock.pausado
            ? 0
            : Math.max(0, wall - receivedAt) * clock.velocidade),
      )
    : 0;
  const authorized =
    data?.perfil_demo?.papel === "passageiro"
      ? false
      : !!data?.operador_autorizado || !!token;
  const refresh = () => setVersion((v) => v + 1);
  async function action(body: unknown) {
    if (!authorized) {
      setOptions(true);
      return false;
    }
    setBusy(true);
    setFailure("");
    try {
      await api("/api/relogio", body, token);
      refresh();
      return true;
    } catch (e) {
      setFailure((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const progress = clock
    ? Math.max(
        0,
        Math.min(
          100,
          ((now - clock.inicio) / (clock.fim - clock.inicio)) * 100,
        ),
      )
    : 0;
  const ended = !!clock && now >= clock.fim;
  return (
    <Context.Provider
      value={{
        data,
        error,
        busy,
        token,
        authorized,
        now,
        refresh,
        access: () =>
          data?.login_demo_ativo ? router.push("/login") : setOptions(true),
        action,
      }}
    >
      <Suspense fallback={null}>
        <SomenteOperacao>
          <header
            className="demo-toolbar"
            aria-label="Controles da demonstração"
          >
            <div className="demo-heading">
              <span className="demo-dot" />
              <strong>Demonstração</strong>
              <span>21 nov 2026 · Rio de Janeiro</span>
            </div>
            <div className="demo-playback">
              <button
                className="demo-play"
                disabled={busy || !clock || ended}
                onClick={() =>
                  action({
                    acao: clock?.pausado ? "iniciar" : "pausar",
                    ...(clock?.pausado ? { velocidade: 30 } : {}),
                  })
                }
              >
                <Icon name={clock?.pausado ? "play" : "pause"} size={16} />
                {clock?.pausado ? "Dar play" : "Pausar"}
              </button>
              <time className="demo-time" aria-label="Horário da demonstração">
                {hora(now)}
              </time>
              <span className="demo-speed">
                30× <span>· 1 hora em 2 min</span>
              </span>
            </div>
            <div className="demo-track">
              <span>{clock ? hora(clock.inicio).slice(0, 5) : "10:15"}</span>
              <progress
                max={100}
                value={progress}
                aria-label="Progresso da demonstração"
              />
              <span>{clock ? hora(clock.fim).slice(0, 5) : "11:31"}</span>
            </div>
            <div className="demo-actions">
              <span className="demo-state">
                {ended
                  ? "Concluída"
                  : clock?.pausado
                    ? "Pausada"
                    : "Em reprodução"}
              </span>
              <button
                className="demo-reset"
                aria-label="Reiniciar demonstração"
                title="Reiniciar demonstração"
                onClick={() => setReset((v) => !v)}
                disabled={busy || !clock}
              >
                <Icon name="reset" size={17} />
              </button>
              <button
                className="demo-options"
                aria-expanded={options}
                onClick={() => setOptions((v) => !v)}
              >
                Opções
              </button>
            </div>
            {options && (
              <div className="demo-options-panel">
                <p>
                  <strong>Sobre esta demonstração</strong>
                  <br />
                  GPS de 21/11/2026. Embarques simulados, sem integração com o
                  Jaé. O relógio é compartilhado entre as telas.
                </p>
                <label>
                  Cenário
                  <select
                    value={clock?.cenario ?? "real"}
                    disabled={busy || !authorized}
                    onChange={async (e) => {
                      if (
                        await action({
                          acao: "reiniciar",
                          cenario: e.target.value,
                        })
                      )
                        setOptions(false);
                    }}
                  >
                    <option value="real">GPS real</option>
                    <option value="falhas_sinteticas">
                      Falhas simuladas no GPS
                    </option>
                  </select>
                </label>
                {!data?.demo_local && (
                  <label>
                    Acesso do apresentador
                    <input
                      type="password"
                      autoComplete="off"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      placeholder="Senha da apresentação"
                    />
                  </label>
                )}
              </div>
            )}
            {reset && (
              <div className="demo-confirm">
                <span>
                  Voltar às 10h15 e limpar os avisos desta apresentação?
                </span>
                <button
                  onClick={async () => {
                    if (await action({ acao: "reiniciar" })) setReset(false);
                  }}
                  disabled={busy}
                >
                  Reiniciar
                </button>
                <button onClick={() => setReset(false)}>Cancelar</button>
              </div>
            )}
            {(failure || error) && (
              <p className="demo-error" role="alert">
                {failure || error}{" "}
                <button onClick={refresh}>Tentar novamente</button>
              </p>
            )}
          </header>
        </SomenteOperacao>
      </Suspense>
      {children}
    </Context.Provider>
  );
}
function SomenteOperacao({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return pathname === "/login" ||
    pathname.startsWith("/p/") ||
    pathname.startsWith("/totem/")
    ? null
    : children;
}
export function useDemo() {
  const value = useContext(Context);
  if (!value) throw Error("DemoProvider ausente");
  return value;
}
