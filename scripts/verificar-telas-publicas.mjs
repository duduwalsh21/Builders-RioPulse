import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";

const base = process.env.DEMO_URL ?? "http://localhost:3000";
const stopId = "2020O00082C0";
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
const checks = [],
  errors = [];
const dir = ".impeccable/review/publico";
fs.mkdirSync(dir, { recursive: true });
async function capture(page, path) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path, fullPage: true, animations: "disabled" });
}
const notice =
  "Aviso de teste de interface: confira a previsão da linha 483 neste ponto.";
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const response = await context.request.get(`${base}/api/chegadas/${stopId}`);
  assert.equal(response.status(), 200);
  const original = await response.json();
  const qa = { published: false, empty: false, error: false, consent: false };
  // Respostas isoladas neste navegador: não publicar avisos nem alterar consentimento no banco.
  await context.route(`**/api/chegadas/${stopId}`, (route) => {
    if (qa.error)
      return route.fulfill({
        status: 503,
        json: { erro: "Falha de conexão simulada pelo teste." },
      });
    return route.fulfill({
      json: {
        ...original,
        chegadas: qa.empty ? [] : original.chegadas,
        avisos: qa.published
          ? [
              {
                id: -1,
                servico: "483",
                texto: notice,
                origem: "mista",
                valido_ate: new Date(
                  original.relogio.agora + 600000,
                ).toISOString(),
              },
            ]
          : [],
      },
    });
  });
  await context.route("**/api/cartao-demo", async (route) => {
    if (route.request().method() === "POST")
      qa.consent = route.request().postDataJSON().consentir;
    await route.fulfill({
      json: {
        nome: "Eduardo",
        cartao: "DEMO ••• 483",
        consentido: qa.consent,
        ultima_validacao: null,
        ok: true,
      },
    });
  });
  const rider = await context.newPage();
  rider.on("pageerror", (e) => errors.push(e.message));
  await rider.goto(`${base}/p/${stopId}`);
  await rider.getByRole("heading", { name: "Próximos ônibus" }).waitFor();
  await rider.evaluate(() => document.fonts.ready);
  assert.equal(await rider.getByLabel("Controles da demonstração").count(), 0);
  await capture(rider, `${dir}/passageiro-390.png`);
  await rider.getByRole("button", { name: "Ativar tema escuro" }).click();
  await capture(rider, `${dir}/passageiro-390-escuro.png`);
  await rider.getByRole("button", { name: "Ativar tema claro" }).click();
  await rider.getByRole("button", { name: "Avisos", exact: true }).click();
  await rider
    .getByRole("heading", { name: "Nenhum aviso publicado agora" })
    .waitFor();
  await expect(rider.getByText(notice)).toHaveCount(0);
  qa.published = true;
  await expect(rider.getByText(notice, { exact: true })).toBeVisible({
    timeout: 8000,
  });
  await capture(rider, `${dir}/avisos-390.png`);
  const board = await context.newPage();
  board.on("pageerror", (e) => errors.push(e.message));
  await board.setViewportSize({ width: 1440, height: 1000 });
  await board.goto(`${base}/totem/${stopId}`);
  await expect(board.getByText(notice, { exact: true })).toBeVisible();
  assert.equal(await board.getByLabel("Controles da demonstração").count(), 0);
  await capture(board, `${dir}/ponto-1440.png`);
  qa.published = false;
  await expect(rider.getByText(notice, { exact: true })).toHaveCount(0, {
    timeout: 8000,
  });
  await expect(board.getByText(notice, { exact: true })).toHaveCount(0, {
    timeout: 8000,
  });
  checks.push(
    "Mesmo aviso nas telas de celular e ponto; remoção refletida nas duas telas (respostas de teste isoladas)",
  );
  await rider.getByRole("button", { name: "Meu cartão", exact: true }).click();
  const confirm = rider.getByRole("button", {
    name: "Confirmar vínculo fictício",
  });
  await expect(confirm).toBeDisabled();
  await rider.getByRole("checkbox").check();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await rider.getByText("Vínculo autorizado", { exact: true }).waitFor();
  await rider.getByRole("button", { name: "Revogar vínculo" }).click();
  await expect(confirm).toBeDisabled();
  await capture(rider, `${dir}/cartao-390.png`);
  checks.push(
    "Cartão fictício exige consentimento explícito e permite revogação; nenhuma alteração no banco",
  );
  await rider.getByRole("button", { name: "Meu ponto", exact: true }).click();
  qa.empty = true;
  await rider
    .getByRole("heading", { name: "Sem previsão disponível agora" })
    .waitFor();
  await capture(rider, `${dir}/vazio-390.png`);
  qa.error = true;
  await rider
    .getByText("Não foi possível atualizar o ponto.", { exact: true })
    .waitFor();
  qa.error = false;
  await rider.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(rider.locator(".public-error")).toHaveCount(0);
  qa.empty = false;
  await rider.locator(".rider-next").waitFor();
  for (const width of [320, 390, 1440]) {
    await rider.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    assert.ok(
      await rider.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `Overflow no passageiro a ${width}px`,
    );
    if (width === 1440) await capture(rider, `${dir}/passageiro-1440.png`);
  }
  checks.push(
    "Celular sem controles administrativos; 320/390/1440px sem overflow; tema claro/escuro; estados vazio, erro e reconexão",
  );
  const admin = await context.newPage();
  admin.on("pageerror", (e) => errors.push(e.message));
  await admin.setViewportSize({ width: 1440, height: 1000 });
  await admin.goto(base);
  await admin.getByRole("button", { name: "Ponto Vivo", exact: true }).click();
  let frame = admin.frameLocator('iframe[title="Prévia do painel Ponto Vivo"]');
  await frame
    .getByRole("heading", { name: original.ponto.nome, exact: true })
    .waitFor();
  qa.published = true;
  await expect(frame.getByText(notice, { exact: true })).toBeVisible({
    timeout: 8000,
  });
  await capture(admin, `${dir}/prefeitura-1440.png`);
  await admin.getByRole("button", { name: "Celular", exact: true }).click();
  frame = admin.frameLocator('iframe[title="Prévia do passageiro no celular"]');
  await frame
    .getByRole("heading", { name: original.ponto.nome, exact: true })
    .waitFor();
  await admin
    .locator("iframe")
    .evaluate((el) => el.scrollIntoView({ block: "start" }));
  await frame.getByRole("button", { name: /^Avisos/ }).click();
  await expect(frame.getByText(notice, { exact: true })).toBeVisible();
  await capture(admin, `${dir}/prefeitura-celular-1440.png`);
  const options = await admin
    .getByLabel("Ponto exibido")
    .locator("option")
    .evaluateAll((nodes) =>
      nodes.map((n) => ({ id: n.value, name: n.textContent })),
    );
  const other = options.find((o) => o.id !== stopId);
  await admin.getByLabel("Ponto exibido").selectOption(other.id);
  await expect(admin.locator("iframe")).toHaveAttribute(
    "src",
    `/p/${other.id}`,
  );
  await expect(
    frame.getByRole("heading", { name: original.ponto.nome, exact: true }),
  ).toHaveCount(0);
  await frame
    .getByRole("heading", {
      name: other.name.slice(0, other.name.lastIndexOf(" · ")),
      exact: true,
    })
    .waitFor();
  checks.push(
    "Prefeitura incorpora as rotas reais de ponto/celular e troca o ponto sem manter dados do anterior",
  );
  await admin.getByLabel("Ponto exibido").selectOption(stopId);
  await admin.setViewportSize({ width: 390, height: 844 });
  await frame
    .getByRole("heading", { name: original.ponto.nome, exact: true })
    .waitFor();
  await frame.locator(".rider-next").waitFor();
  await capture(admin, `${dir}/prefeitura-390.png`);
  assert.ok(
    await admin.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await admin.setViewportSize({ width: 1440, height: 1000 });
  await admin.getByRole("button", { name: "Ocorrências", exact: true }).click();
  const clearStop = admin.getByRole("button", {
    name: "Todos os pontos",
    exact: true,
  });
  if (await clearStop.isVisible()) await clearStop.click();
  await admin.locator(".queue-event").first().click();
  await admin
    .getByLabel("Texto do aviso")
    .fill("Texto de prévia: ainda não publicado.");
  await admin.getByRole("heading", { name: /Prévia do aviso/ }).waitFor();
  await expect(
    admin.getByText("Ainda não publicado. Depende da sua aprovação.", {
      exact: false,
    }),
  ).toBeVisible();
  await capture(admin, `${dir}/rascunho-1440.png`);
  checks.push(
    "Dossiê mostra o texto no componente público e identifica a prévia como não publicada",
  );
  await context.close();
  assert.deepEqual(errors, []);
  const report = {
    ok: true,
    checks,
    erros_javascript: errors,
    capturas: dir,
    avisos_e_consentimento: "Mocks somente no navegador; banco preservado",
  };
  fs.writeFileSync(
    "reports/telas-publicas.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
