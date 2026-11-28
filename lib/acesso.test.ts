import { test } from "node:test";
import assert from "node:assert/strict";
import { demonstracaoLocal } from "./acesso";
const env = {
  DEMO_LOCAL: "true",
  NODE_ENV: "development",
  DATABASE_URL: "postgres://local:local@localhost:5433/demo",
};
test("apresentação local permite operar sem expor senha", () => {
  assert.equal(
    demonstracaoLocal(
      new Request("http://localhost:3000/api/relogio", {
        headers: {
          origin: "http://localhost:3000",
          "sec-fetch-site": "same-origin",
        },
      }),
      env,
    ),
    true,
  );
  assert.equal(
    demonstracaoLocal(
      new Request("http://localhost:3000/api/relogio", {
        headers: {
          host: "127.0.0.1:3000",
          origin: "http://127.0.0.1:3000",
          "sec-fetch-site": "same-origin",
        },
      }),
      env,
    ),
    true,
  );
});
test("produção, banco externo e flag ausente mantêm autenticação", () => {
  const request = new Request("http://localhost:3000/api/relogio");
  for (const overrides of [
    { NODE_ENV: "production" },
    { DEMO_LOCAL: "false" },
    { DATABASE_URL: "postgres://local:local@db.example/demo" },
  ])
    assert.equal(demonstracaoLocal(request, { ...env, ...overrides }), false);
});
test("página externa não consegue controlar a demonstração local", () => {
  const cases: Record<string, string>[] = [
    { origin: "https://outside.example" },
    { "sec-fetch-site": "cross-site" },
    { origin: "http://localhost:4444" },
  ];
  for (const headers of cases)
    assert.equal(
      demonstracaoLocal(
        new Request("http://localhost:3000/api/relogio", { headers }),
        env,
      ),
      false,
    );
  assert.equal(
    demonstracaoLocal(new Request("https://demo.example/api/relogio"), env),
    false,
  );
});
