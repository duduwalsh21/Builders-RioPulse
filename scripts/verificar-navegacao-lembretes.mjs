import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";

const base = process.env.DEMO_URL ?? "http://localhost:3000",
  stop = "2020O00082C0";
const dir = ".impeccable/review/navegacao-lembretes";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
const checks = [],
  errors = [],
  captures = [],
  created = [];
let rider;
async function capture(page, name, width, height = 844) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    `Overflow ${name}`,
  );
  await page.screenshot({
    path: `${dir}/${name}.png`,
    fullPage: !name.startsWith("prefeitura"),
    animations: "disabled",
  });
  captures.push(name);
}
try {
  rider = await browser.newContext({
    locale: "pt-BR",
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  await rider.addInitScript(() => {
    let permission = "default";
    window.__notifications = [];
    if (!("Notification" in window) || !("serviceWorker" in navigator)) return;
    Object.defineProperty(Notification, "permission", {
      get: () => permission,
    });
    Notification.requestPermission = async () => {
      permission = "granted";
      return permission;
    };
    const registration = {
      active: true,
      showNotification: async (title, options) =>
        window.__notifications.push({ title, options }),
    };
    navigator.serviceWorker.register = async () => registration;
    Object.defineProperty(navigator.serviceWorker, "ready", {
      get: () => Promise.resolve(registration),
    });
  });
  let r = await rider.request.post(`${base}/api/sessao`, {
    data: { email: "eduardo@demo.local", senha: "demo123" },
  });
  assert.equal(r.status(), 200);
  const priorResponse = await rider.request.get(`${base}/api/lembretes/agenda`);
  assert.equal(priorResponse.status(), 200);
  const prior = await priorResponse.json(),
    priorIds = new Set(prior.agendas.map((a) => a.id));
  const horario = ["11:30", "11:31", "11:32", "11:33"].find(
    (h) => !prior.agendas.some((a) => a.horario === h && a.stop_id === stop),
  );
  assert.ok(horario);
  r = await rider.request.post(`${base}/api/lembretes/agenda`, {
    data: { acao: "criar", stop_id: stop, linhas: ["NAO-EXISTE"], horario },
  });
  assert.equal(r.status(), 400);
  r = await rider.request.post(`${base}/api/lembretes/agenda`, {
    data: { acao: "criar", stop_id: stop, linhas: ["100"], horario: "25:61" },
  });
  assert.equal(r.status(), 400);
  r = await rider.request.post(`${base}/api/lembretes/agenda`, {
    headers: { Origin: "https://outra-origem.invalid" },
    data: { acao: "criar", stop_id: stop, linhas: ["100"], horario },
  });
  assert.equal(r.status(), 403);
  checks.push(
    "API valida horário, atendimento da linha ao ponto e origem da requisição",
  );
  const page = await rider.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/p/${stop}`);
  const nav = page.getByRole("navigation", { name: "Navegação do passageiro" });
  await expect(nav.getByRole("button")).toHaveCount(5);
  await expect(
    nav.getByRole("button", { name: "Meu cartão", exact: true }),
  ).toHaveCount(1);
  await expect(
    nav.getByRole("button", { name: "Cartão", exact: true }),
  ).toHaveCount(0);
  await nav.getByRole("button", { name: "Lembretes", exact: true }).click();
  const form = page.locator(".reminder-form");
  await expect(form.getByRole("checkbox", { name: /^100\b/ })).toBeVisible();
  await form.getByRole("checkbox", { name: /^100\b/ }).check();
  await form.getByRole("checkbox", { name: /^483\b/ }).check();
  await page.getByLabel("Horário de embarque", { exact: true }).fill(horario);
  const saved = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/lembretes/agenda") &&
      r.request().method() === "POST",
  );
  await page
    .getByRole("button", { name: "Salvar lembrete diário", exact: true })
    .click();
  const result = await (await saved).json();
  assert.ok(result.ok);
  assert.ok(!priorIds.has(result.id));
  created.push(result.id);
  const row = page.locator(".saved-reminder").filter({ hasText: horario });
  await expect(row).toContainText("100, 483", { timeout: 10000 });
  r = await rider.request.post(`${base}/api/lembretes/agenda`, {
    data: {
      acao: "criar",
      stop_id: stop,
      linhas: ["483", "100", "483"],
      horario,
    },
  });
  assert.equal((await r.json()).id, result.id);
  await page.goto(`${base}/p/${stop}?aba=lembretes`);
  await expect(row).toContainText("todos os dias");
  await row.getByRole("button", { name: "Pausar", exact: true }).click();
  await expect(row.getByText("Pausado", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: "Retomar", exact: true }).click();
  await expect(row.getByText("Ativo", { exact: true })).toBeVisible();
  checks.push(
    "Cadastro real persiste no banco, deduplica reenvio e permite pausar e retomar",
  );
  await capture(page, "lembretes-390", 390);
  await capture(page, "lembretes-320", 320);
  await capture(page, "lembretes-1440", 1440, 1000);
  await page
    .getByRole("button", { name: "Ativar tema escuro", exact: true })
    .click();
  await capture(page, "lembretes-dark-390", 390);
  await page
    .getByRole("button", { name: "Ativar tema claro", exact: true })
    .click();
  await form.getByRole("button", { name: "Trocar", exact: true }).click();
  await page.getByRole("searchbox").fill("ZZZSEMRESULTADO000");
  await expect(page.getByText(/Nenhum ponto encontrado/)).toBeVisible();
  await form.getByRole("button", { name: "Fechar busca", exact: true }).click();
  await nav
    .getByRole("button", { name: "Estações/pontos", exact: true })
    .click();
  await page.getByRole("searchbox").fill("Botafogo");
  await expect(
    page.locator(".rider-directory .stop-search-results button").first(),
  ).toBeVisible();
  await capture(page, "pontos-390", 390);
  await capture(page, "pontos-320", 320);
  const directoryResponse = await rider.request.get(
    `${base}/api/pontos?q=Botafogo&selecionado=${stop}`,
  );
  const directory = await directoryResponse.json();
  const other = directory.pontos.find((p) => p.stop_id !== stop);
  await page
    .getByRole("button", {
      name: `Selecionar ${other.nome}, ${other.stop_id}`,
      exact: true,
    })
    .click();
  await page.waitForURL(`**/p/${other.stop_id}`);
  await expect(
    page.getByRole("heading", { name: other.nome, exact: true }),
  ).toBeVisible();
  checks.push(
    "Navegação tem cinco entradas; busca, vazio e troca efetiva do ponto funcionam",
  );

  // Avisos e falhas de UI isolados: não mover relógio nem esperar uma viagem real.
  const latest = await (
    await rider.request.get(`${base}/api/lembretes/agenda`)
  ).json();
  let failSave = false,
    seenNotification = false;
  const fake = {
    id: 999999,
    servico: "100",
    antecedencia_min: 15,
    fonte: "frequencia_gtfs",
    chegada_prevista: latest.agora + 15 * 60_000,
    disparado_em: latest.agora,
    lido_em: null,
    stop_id: stop,
    ponto: "Botafogo de Futebol e Regatas",
  };
  await rider.route("**/api/lembretes/agenda", async (route) => {
    if (route.request().method() === "GET")
      return route.fulfill({
        json: {
          ...latest,
          notificacoes: [
            {
              ...fake,
              lido_em: seenNotification ? new Date().toISOString() : null,
            },
          ],
        },
      });
    if (route.request().postDataJSON().acao === "ler") {
      seenNotification = true;
      return route.fulfill({ json: { ok: true } });
    }
    if (failSave)
      return route.fulfill({
        status: 503,
        json: { erro: "Falha de gravação simulada pelo teste." },
      });
    return route.continue();
  });
  await page.goto(`${base}/p/${stop}`);
  await expect(page.locator(".reminder-inbox")).toBeVisible();
  await page.locator(".reminder-inbox").click();
  await expect(page.locator(".reminder-notification")).toContainText(
    "GTFS · sem GPS",
  );
  await page
    .getByRole("button", {
      name: "Ativar notificações do navegador",
      exact: true,
    })
    .click();
  await expect
    .poll(() => page.evaluate(() => window.__notifications.length))
    .toBe(1);
  await expect(
    page.getByText(/Notificações do navegador ativadas/),
  ).toBeVisible();
  await capture(page, "aviso-390", 390);
  await page
    .getByRole("button", { name: "Marcar como lido", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Marcar como lido", exact: true }),
  ).toHaveCount(0);
  failSave = true;
  await form.getByRole("checkbox", { name: /^100\b/ }).check();
  await page.getByLabel("Horário de embarque", { exact: true }).fill("11:42");
  await page
    .getByRole("button", { name: "Salvar lembrete diário", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Falha de gravação simulada" }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Horário de embarque", { exact: true }),
  ).toHaveValue("11:42");
  await expect(form.getByRole("checkbox", { name: /^100\b/ })).toBeChecked();
  await capture(page, "erro-390", 390);
  checks.push(
    "Lembrete aparece fora da aba, abre o histórico e pode ser lido; notificação usa permissão explícita; erro preserva formulário",
  );

  const admin = await browser.newContext({
    locale: "pt-BR",
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  r = await admin.request.post(`${base}/api/sessao`, {
    data: { email: "prefeitura@demo.local", senha: "demo123" },
  });
  assert.equal(r.status(), 200);
  const state = await (await admin.request.get(`${base}/api/estado`)).json();
  const event =
    state.eventos.find((e) => e.tipo === "acidente_simulado") ??
    state.eventos[0];
  const dossier = await (
    await admin.request.get(`${base}/api/eventos/${event.id}`)
  ).json();
  dossier.evento = {
    ...dossier.evento,
    elegivel_ia: true,
    resolvido_em: null,
    status: "novo",
  };
  dossier.investigacao = null;
  let investigates = 0,
    publishes = 0;
  await admin.route("**/api/estado", (route) =>
    route.fulfill({
      json: {
        ...state,
        ia_configurada: true,
        eventos: [dossier.evento],
        relogio: { ...state.relogio, pausado: true },
      },
    }),
  );
  await admin.route("**/api/eventos", (route) =>
    route.fulfill({ json: { eventos: [dossier.evento] } }),
  );
  await admin.route(`**/api/eventos/${event.id}`, (route) =>
    route.fulfill({ json: dossier }),
  );
  await admin.route(`**/api/eventos/${event.id}/investigar`, (route) => {
    investigates++;
    dossier.investigacao = {
      status: "concluida",
      modelo: "fixture de interface",
      as_of: new Date(state.relogio.agora).toISOString(),
      diagnostico:
        "Investigação de teste concluída. Confira a evidência antes de publicar.",
      recomendacao: "verificar",
      texto_sugerido:
        "Simulação: confira as chegadas da linha 483 neste ponto.",
      pontos_sugeridos: [stop],
      erro: null,
      passos: [],
    };
    return route.fulfill({ json: { pendente: false } });
  });
  await admin.route(`**/api/eventos/${event.id}/decisao`, (route) => {
    publishes++;
    return route.fulfill({ json: { ok: true } });
  });
  const operation = await admin.newPage();
  operation.on("pageerror", (e) => errors.push(e.message));
  await operation.goto(base);
  await operation.locator(".queue-event").first().click();
  const drawer = operation.getByRole("dialog", {
    name: "Revisão de ocorrência",
  });
  await expect(drawer.locator(".passages-disclosure")).not.toHaveAttribute(
    "open",
  );
  await drawer.locator(".passages-disclosure summary").click();
  await expect(drawer.locator(".passages-disclosure")).toHaveAttribute(
    "open",
    "",
  );
  await drawer.locator(".passages-disclosure summary").click();
  await capture(operation, "prefeitura-1440", 1440, 1000);
  await capture(operation, "prefeitura-390", 390);
  await drawer
    .getByRole("button", { name: "Investigar com IA", exact: true })
    .click();
  await expect(
    drawer.getByText("Investigação de teste concluída.", { exact: false }),
  ).toBeVisible();
  assert.equal(investigates, 1);
  assert.equal(publishes, 0);
  await drawer
    .getByRole("button", { name: "Usar sugestão no aviso", exact: true })
    .click();
  await expect(
    drawer.getByLabel("Texto do aviso", { exact: true }),
  ).toHaveValue("Simulação: confira as chegadas da linha 483 neste ponto.");
  await expect(
    drawer.getByRole("button", { name: "Aprovar e publicar", exact: true }),
  ).toBeEnabled();
  await drawer
    .getByRole("link", { name: "Decisão e publicação", exact: true })
    .click();
  await operation.screenshot({
    path: `${dir}/decisao-390.png`,
    animations: "disabled",
  });
  captures.push("decisao-390");
  await drawer
    .getByRole("button", { name: "Aprovar e publicar", exact: true })
    .click();
  assert.equal(publishes, 1);
  checks.push(
    "Passagens iniciam recolhidas; investigar, usar sugestão e aprovar são ações separadas; nenhuma publicação ou IA reais no teste",
  );
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    "reports/navegacao-lembretes-ui.json",
    JSON.stringify(
      {
        ok: true,
        checks,
        captures,
        errors,
        banco:
          "Cadastro temporário real, removido ao final. Avisos e decisões de UI são fixtures.",
      },
      null,
      2,
    ) + "\n",
  );
  console.log(JSON.stringify({ ok: true, checks, captures, errors }, null, 2));
} finally {
  for (const id of created) {
    const response = await rider.request.post(`${base}/api/lembretes/agenda`, {
      data: { acao: "remover", id },
    });
    if (!response.ok())
      console.error(`Não foi possível remover o lembrete de teste ${id}.`);
  }
  await browser.close();
}
