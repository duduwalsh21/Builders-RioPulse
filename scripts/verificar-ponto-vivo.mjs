import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";

const base = process.env.DEMO_URL ?? "http://localhost:3000";
const stopId = "2020O00082C0";
const dir = ".impeccable/review/ponto-vivo";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
const checks = [],
  errors = [],
  viewports = [];
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  });
  const response = await context.request.get(`${base}/api/chegadas/${stopId}`);
  assert.equal(response.status(), 200);
  const original = await response.json();
  assert.equal(original.painel.janela_min, 20);
  assert.ok(original.painel.linhas.length > 1);
  assert.ok(
    original.painel.chegadas.some((p) => p.fonte === "frequencia_gtfs"),
  );
  for (const p of original.painel.chegadas) {
    assert.ok(p.chegada_prevista >= original.painel.de);
    assert.ok(p.chegada_prevista <= original.painel.ate);
  }
  checks.push("API real retorna várias linhas dentro da janela de 20 minutos");
  let payload = structuredClone(original),
    failure = false;
  // Cenários de interface ficam somente neste navegador. Não alteram relógio,
  // incidentes, previsões nem avisos do banco compartilhado.
  await context.route(`**/api/chegadas/${stopId}`, (route) =>
    route.fulfill(
      failure
        ? {
            status: 503,
            json: { erro: "Falha de conexão simulada pelo teste." },
          }
        : { json: payload },
    ),
  );
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/totem/${stopId}`);
  const rows = page.locator(".point-arrivals tbody tr");
  await expect(rows).toHaveCount(original.painel.chegadas.length);
  await page.evaluate(() => document.fonts.ready);
  await expect(
    page.getByRole("heading", { name: "Próximos 20 minutos" }),
  ).toBeVisible();
  assert.equal(await page.getByLabel("Controles da demonstração").count(), 0);
  await expect(
    page.locator('[data-fonte="frequencia_gtfs"]').first(),
  ).toContainText("sem GPS");
  for (const alerta of original.painel.alertas_simulados) {
    await expect(
      page.getByRole("heading", {
        name: `${alerta.titulo} · linha ${alerta.servico}`,
      }),
    ).toBeVisible();
    if (alerta.proxima_chegada > original.painel.ate)
      await expect(page.getByText(/fora da janela abaixo/)).toBeVisible();
  }
  checks.push(
    "Alerta ativo, atraso, validade e indicação de demonstração antes da lista",
  );
  async function capture(name, width, height) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    const measurement = await page.evaluate(() => ({
      width: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      visibleRows: [
        ...document.querySelectorAll(".point-arrivals tbody tr"),
      ].filter((row) => row.getBoundingClientRect().bottom <= innerHeight)
        .length,
    }));
    assert.ok(
      measurement.documentWidth <= width + 1,
      `Overflow em ${name}: ${JSON.stringify(measurement)}`,
    );
    if (width >= 1440) assert.ok(measurement.visibleRows >= 3);
    viewports.push({ name, ...measurement });
    await page.screenshot({
      path: `${dir}/${name}.png`,
      fullPage: true,
      animations: "disabled",
    });
  }
  await capture("desktop", 1440, 1000);
  await capture("mobile", 390, 844);
  await capture("user-1884", 1884, 887);
  await capture("narrow-320", 320, 844);
  const theme = page.getByRole("button", { name: "Ativar tema escuro" });
  await theme.focus();
  await expect(theme).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await capture("desktop-dark", 1440, 1000);
  await capture("mobile-dark", 390, 844);
  await capture("user-1884-dark", 1884, 887);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(rows).toHaveCount(original.painel.chegadas.length);
  checks.push(
    "Temas claro/escuro, teclado e persistência; 320, 390, 1440 e 1884 px sem overflow",
  );

  // Mistura GPS + GTFS para conferir a distinção visual, sem depender da fase
  // atual do replay ou mover um veículo de verdade.
  const mixed = structuredClone(original);
  mixed.painel.chegadas.push({
    id: "gps:teste-interface",
    servico: "483",
    destino: "Penha",
    chegada_prevista: mixed.relogio.agora + 14 * 60_000,
    fonte: "gps",
    id_veiculo: "teste-interface",
    atraso_simulado_min: 12,
  });
  mixed.painel.chegadas.sort((a, b) => a.chegada_prevista - b.chegada_prevista);
  mixed.painel.linhas = [
    ...new Set(mixed.painel.chegadas.map((p) => p.servico)),
  ];
  mixed.painel.alertas_simulados = mixed.painel.alertas_simulados.map((a) => ({
    ...a,
    proxima_chegada: mixed.relogio.agora + 14 * 60_000,
  }));
  payload = mixed;
  await expect(page.locator('[data-fonte="gps"]').last()).toContainText(
    "GPS do replay",
  );
  await expect(page.locator('[data-fonte="gps"]').last()).toContainText(
    "+12 min",
  );
  await expect(
    page.locator('[data-fonte="gps"]').last().locator(".point-minutes"),
  ).not.toContainText("≈");
  await capture("mixed-sources", 1440, 1000);
  checks.push(
    "GPS e frequência distinguíveis; atraso na linha e minutos aproximados somente no GTFS",
  );

  payload = {
    ...original,
    painel: {
      ...original.painel,
      chegadas: [],
      linhas: [],
      alertas_simulados: [],
    },
  };
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("heading", {
      name: "Sem chegadas previstas nos próximos 20 minutos",
    }),
  ).toBeVisible({ timeout: 8000 });
  await page.screenshot({
    path: `${dir}/empty.png`,
    fullPage: true,
    animations: "disabled",
  });
  failure = true;
  await expect(page.locator(".public-error")).toContainText(
    "Não foi possível atualizar o ponto",
    { timeout: 8000 },
  );
  await page.screenshot({
    path: `${dir}/error.png`,
    fullPage: true,
    animations: "disabled",
  });
  failure = false;
  payload = original;
  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page.locator(".public-error")).toHaveCount(0);
  await expect(rows).toHaveCount(original.painel.chegadas.length);
  checks.push(
    "Estado vazio, falha de atualização e recuperação pelo botão Tentar novamente",
  );
  await expect(
    page.getByRole("link", { name: /Acompanhar no celular/ }),
  ).toHaveAttribute("href", `/p/${stopId}`);
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    "reports/ponto-vivo-ui.json",
    JSON.stringify(
      {
        ok: true,
        checks,
        viewports,
        api: {
          linhas: original.painel.linhas,
          chegadas: original.painel.chegadas.length,
        },
        errors,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(JSON.stringify({ ok: true, checks, viewports, errors }, null, 2));
} finally {
  await browser.close();
}
