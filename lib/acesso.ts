/** Modo de apresentação explícito, restrito ao servidor e ao banco locais. */
export function demonstracaoLocal(
  request: Request,
  env: {
    DEMO_LOCAL?: string;
    NODE_ENV?: string;
    DATABASE_URL?: string;
  } = process.env,
): boolean {
  if (env.DEMO_LOCAL !== "true" || env.NODE_ENV === "production") return false;
  const local = new Set(["localhost", "127.0.0.1", "[::1]"]);
  try {
    const url = new URL(request.url);
    // Next pode normalizar request.url para localhost; Host preserva o endereço usado pelo navegador.
    const visibleUrl = new URL(
      `${url.protocol}//${request.headers.get("host") ?? url.host}`,
    );
    if (
      !local.has(url.hostname) ||
      !local.has(visibleUrl.hostname) ||
      !local.has(new URL(env.DATABASE_URL ?? "").hostname)
    )
      return false;
    const origin = request.headers.get("origin");
    if (origin && origin !== visibleUrl.origin) return false;
    const site = request.headers.get("sec-fetch-site");
    return !site || site === "same-origin" || site === "none";
  } catch {
    return false;
  }
}
