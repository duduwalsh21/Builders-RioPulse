import { chromium } from "@playwright/test";
import nextEnv from "@next/env";
import assert from "node:assert/strict";
import fs from "node:fs";
nextEnv.loadEnvConfig(process.cwd(), true);
const base = process.env.DEMO_URL ?? "http://localhost:3000";
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
const errors = [];
const checks = [];
const contrasts = {};
fs.mkdirSync("/tmp/rio-pulse-shots", { recursive: true });
async function captureThemes(page, surface, width) {
  for (const theme of ["claro", "escuro"]) {
    const toggle = page.getByRole("button", { name: `Ativar tema ${theme}` });
    if (await toggle.count()) await toggle.press("Enter");
    await page.evaluate(() => document.fonts.ready);
    assert.equal(
      await page
        .locator("html")
        .evaluate((el) => el.classList.contains("dark")),
      theme === "escuro",
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `Overflow em ${surface}, tema ${theme}, ${width}px`,
    );
    if (surface === "operacao") {
      const ratios = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        const probe = document.createElement("span");
        document.body.append(probe);
        const luminance = (token) => {
          probe.style.color = `var(${token})`;
          context.fillStyle = getComputedStyle(probe).color;
          context.fillRect(0, 0, 1, 1);
          const rgb = Array.from(context.getImageData(0, 0, 1, 1).data)
            .slice(0, 3)
            .map((v) => {
              v /= 255;
              return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
            });
          return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
        };
        const pairs = [
          ["--foreground", "--background"],
          ["--muted-foreground", "--card"],
          ["--primary-foreground", "--button-primary"],
          ["--link-foreground", "--card"],
          ["--nav-active-foreground", "--sidebar-accent"],
          ["--green", "--green-bg"],
          ["--amber", "--amber-bg"],
          ["--red", "--red-bg"],
        ];
        const result = pairs.map(([foreground, background]) => {
          const a = luminance(foreground),
            b = luminance(background);
          return {
            foreground,
            background,
            ratio: +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(
              2,
            ),
          };
        });
        probe.remove();
        return result;
      });
      contrasts[theme] = ratios;
      for (const pair of ratios)
        assert.ok(
          pair.ratio >= 4.5,
          `Contraste ${theme}: ${JSON.stringify(pair)}`,
        );
    }
    await page.screenshot({
      path: `/tmp/rio-pulse-shots/${surface}-${theme}-${width}.png`,
      fullPage: true,
    });
  }
  checks.push(
    `${surface} ${width}px: temas claro/escuro, troca por teclado e sem overflow`,
  );
}
try {
  const demoPage = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  demoPage.on("pageerror", (e) => errors.push(e.message));
  await demoPage.goto(base);
  await demoPage
    .getByRole("heading", { name: "Mapa operacional", exact: true })
    .waitFor();
  const state = async () =>
    (await demoPage.request.get(`${base}/api/estado`)).json();
  assert.equal(
    (await state()).demo_local,
    true,
    "Teste requer o modo de demonstração local",
  );
  await demoPage.request.post(`${base}/api/relogio`, {
    data: { acao: "reiniciar", cenario: "real" },
  });
  await demoPage.reload();
  await demoPage
    .getByRole("button", { name: "Dar play", exact: true })
    .waitFor();
  const before = await state();
  await demoPage.getByRole("button", { name: "Dar play", exact: true }).click();
  await demoPage.getByRole("button", { name: "Pausar", exact: true }).waitFor();
  const startedAt = Date.now();
  const running = await state();
  assert.equal(running.relogio.velocidade, 30);
  await demoPage.waitForTimeout(4500);
  await demoPage.getByRole("button", { name: "Pausar", exact: true }).click();
  await demoPage
    .getByRole("button", { name: "Dar play", exact: true })
    .waitFor();
  const paused = await state();
  assert.equal(paused.relogio.pausado, true);
  const advanced = paused.relogio.agora - running.relogio.agora;
  assert.ok(
    advanced >= 120000 && advanced < (Date.now() - startedAt + 2000) * 31,
    "O relógio precisa avançar a 30×",
  );
  assert.ok(
    paused.mapa.some((v) =>
      before.mapa.some(
        (b) => b.id === v.id && (b.lat !== v.lat || b.lon !== v.lon),
      ),
    ),
    "Posições precisam mudar durante a reprodução",
  );
  await demoPage.getByRole("button", { name: "Dar play", exact: true }).click();
  await demoPage.getByRole("button", { name: "Pausar", exact: true }).waitFor();
  const dossierPromise = demoPage.waitForResponse(
    (response) =>
      /\/api\/eventos\/\d+$/.test(new URL(response.url()).pathname) &&
      response.ok(),
  );
  await demoPage.locator(".queue-event").first().click();
  const dossier = await (await dossierPromise).json();
  await demoPage
    .getByRole("heading", { name: "Passagens observadas" })
    .waitFor();
  assert.equal(
    (await state()).relogio.pausado,
    true,
    "Abrir ocorrência pausa a demo",
  );
  const noticeText =
    "Linha em acompanhamento. Consulte as próximas chegadas neste ponto.";
  await demoPage.getByLabel("Texto do aviso").fill(noticeText);
  const points = demoPage.locator(".point-options input[type=checkbox]");
  if (!(await demoPage.locator(".point-options input:checked").count()))
    await points.first().check();
  await demoPage
    .getByRole("button", { name: "Aprovar e publicar", exact: true })
    .click();
  await demoPage
    .getByText("Esta decisão já foi registrada.", { exact: false })
    .waitFor();
  const publishedStop = dossier.evento.stop_id ?? dossier.pontos[0].stop_id;
  const publicPage = await browser.newPage();
  await publicPage.goto(`${base}/totem/${publishedStop}`);
  await publicPage.getByText(noticeText, { exact: true }).waitFor();
  await publicPage.goto(`${base}/p/${publishedStop}`);
  await publicPage.getByText(noticeText, { exact: true }).waitFor();
  await publicPage.close();
  checks.push(
    "Aprovação manual pela tela publica o mesmo aviso no ponto e no celular",
  );
  await demoPage.getByRole("button", { name: "Fechar ocorrência" }).click();
  await demoPage
    .getByRole("button", { name: "Reiniciar demonstração" })
    .click();
  await demoPage
    .getByRole("button", { name: "Reiniciar", exact: true })
    .click();
  await demoPage.waitForTimeout(2000);
  const reset = await state();
  assert.equal(reset.relogio.agora, reset.relogio.inicio);
  assert.equal(reset.relogio.pausado, true);
  checks.push(
    "Play sem senha a 30×; relógio e posições avançam; revisão pausa; reinício volta às 10h15",
  );
  await demoPage.close();
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 1440 ? 1000 : 844 },
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base);
    await page
      .getByRole("heading", { name: "Mapa operacional", exact: true })
      .waitFor();
    await page
      .locator(".leaflet-tile-loaded")
      .first()
      .waitFor({ timeout: 20000 });
    await page.locator(".bus-marker").first().waitFor();
    assert.equal(
      await page.locator('input[type="password"]:visible').count(),
      0,
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Dar play", exact: true })
        .isEnabled(),
      true,
    );
    await captureThemes(page, "operacao", width);
    await page.getByRole("button", { name: "483 · Botafogo" }).click();
    await page.waitForTimeout(2300);
    assert.equal(
      await page.getByLabel("Filtrar linha no mapa").inputValue(),
      "483",
    );
    await page.getByLabel("Incluir resolvidas e decididas").check();
    const events = page.locator(".queue-event");
    if (!(await events.count())) {
      await page
        .getByRole("button", { name: "Todos os pontos", exact: true })
        .click();
      await page.getByLabel("Filtrar linha no mapa").selectOption("");
      await events.first().waitFor();
    }
    if (await events.count()) {
      await events.first().click();
      await page
        .getByRole("heading", { name: "Passagens observadas" })
        .waitFor();
      await page.screenshot({
        path: `/tmp/rio-pulse-shots/ocorrencia-${width}.png`,
        fullPage: true,
      });
      await page.getByRole("button", { name: "Fechar ocorrência" }).click();
    }
    await page.reload();
    await page.getByRole("button", { name: "Ativar tema claro" }).waitFor();
    assert.equal(await page.locator("html").getAttribute("class"), "dark");
    checks.push(
      `Tema persistido, filtro 483 e revisão da ocorrência em ${width}px`,
    );
    const unauthorized = await page.request.post(`${base}/api/relogio`, {
      headers: {
        Origin: "https://outside.example",
        "Sec-Fetch-Site": "cross-site",
      },
      data: { acao: "iniciar" },
    });
    assert.equal(unauthorized.status(), 401);
    const invalid = await page.request.post(`${base}/api/relogio`, {
      data: { acao: "velocidade", velocidade: 31 },
    });
    assert.equal(invalid.status(), 400);
    await page.goto(`${base}/totem/2020O00082C0`);
    await page
      .getByRole("heading", {
        name: "Botafogo de Futebol e Regatas",
        exact: true,
      })
      .waitFor();
    await page
      .getByText("Atualizado com dados disponíveis até", { exact: false })
      .waitFor();
    assert.equal(await page.locator("html").getAttribute("class"), "dark");
    await captureThemes(page, "ponto", width);
    await page.goto(`${base}/p/2020O00082C0`);
    await page.getByRole("button", { name: "Meu cartão", exact: true }).click();
    await page
      .getByRole("heading", { name: "Eduardo, passageiro de demonstração" })
      .waitFor();
    assert.equal(
      await page
        .getByRole("button", { name: "Confirmar vínculo fictício" })
        .isEnabled(),
      false,
    );
    await captureThemes(page, "passageiro", width);
    checks.push(
      `Ponto/passageiro ${width}px; consentimento necessário; origem externa rejeitada; velocidade inválida rejeitada`,
    );
    await page.close();
  }
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    "reports/interface.json",
    JSON.stringify(
      {
        ok: true,
        navegador: "Chromium headless",
        checks,
        contraste_srgb: contrasts,
        erros_javascript: errors,
        capturas: "/tmp/rio-pulse-shots",
      },
      null,
      2,
    ) + "\n",
  );
  console.log(JSON.stringify({ ok: true, checks, erros_javascript: errors }));
} finally {
  await browser.close();
}
