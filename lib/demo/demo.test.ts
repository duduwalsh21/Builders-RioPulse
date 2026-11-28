import assert from "node:assert/strict";
import { test } from "node:test";
import { criarSessao, verificarSessao, COOKIE_DEMO } from "./sessao";
import { operador, HttpError } from "../http";
import {
  aplicarImpactos,
  impactosAtivos,
  CENARIOS_DEMO,
  REGRA_CENARIO,
  type ImpactoDemo,
} from "./cenarios";
import type { Prediction } from "../motor/types";

test("sessão expira, não aceita adulteração nem outra chave", () => {
  const cookie = criarSessao("passageiro", "chave-teste", 100);
  assert.equal(
    verificarSessao(cookie, "chave-teste", 101)?.papel,
    "passageiro",
  );
  assert.equal(verificarSessao(cookie, "chave-teste", 100 + 8 * 3600000), null);
  assert.equal(verificarSessao(cookie + "x", "chave-teste", 101), null);
  assert.equal(verificarSessao(cookie, "outra-chave", 101), null);
  assert.equal(verificarSessao(".invalida", "chave-teste", 101), null);
});
test("perfil passageiro não pode operar, mesmo em DEMO_LOCAL; prefeitura pode", () => {
  const previous = {
    DEMO_LOGIN: process.env.DEMO_LOGIN,
    DEMO_LOCAL: process.env.DEMO_LOCAL,
    OPERATOR_TOKEN: process.env.OPERATOR_TOKEN,
  };
  Object.assign(process.env, {
    DEMO_LOGIN: "true",
    DEMO_LOCAL: "true",
    OPERATOR_TOKEN: "chave-teste",
  });
  try {
    const req = (papel: "passageiro" | "prefeitura") =>
      new Request("http://localhost:3000/api/cenarios-demo", {
        headers: {
          cookie: `${COOKIE_DEMO}=${criarSessao(papel)}`,
          host: "localhost:3000",
          origin: "http://localhost:3000",
        },
      });
    assert.throws(
      () => operador(req("passageiro")),
      (e) => e instanceof HttpError && e.status === 403,
    );
    assert.doesNotThrow(() => operador(req("prefeitura")));
    assert.throws(
      () => operador(new Request("http://localhost:3000/api/relogio")),
      (e) => e instanceof HttpError && e.status === 401,
    );
  } finally {
    for (const [k, v] of Object.entries(previous)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});
const base: Prediction = {
  id_veiculo: "bus1",
  servico: "483",
  destino: "Penha",
  shape_id: "shape",
  stop_id: "stop",
  feita_em: 1000,
  chegada_prevista: 10000,
  metodo: "histórico",
  amostras: 5,
};
const impacto: ImpactoDemo = {
  evento_id: 1,
  mock: true,
  codigo: "acidente",
  titulo: "Acidente",
  resumo: "Simulação",
  rodada: "run",
  origem: "sintetica",
  ocorrido_em: 1000,
  disponivel_em: 2000,
  observado_ate: 1000,
  fim_em: 5000,
  atraso_min: 12,
  stop_id: "stop",
  servico: "483",
  shape_id: "shape",
  veiculo_alvo: null,
  texto_aviso: "Simulação: acidente.",
  ressalva: "Fictício",
};
test("incidente respeita disponibilidade, rodada, resolução e duração", () => {
  const e = {
    id: 1,
    regra: REGRA_CENARIO,
    rodada_id: "run",
    evidencia: impacto,
    resolvido_em: null,
  };
  assert.equal(impactosAtivos([e], 1999, "run").length, 0);
  assert.equal(impactosAtivos([e], 2000, "run").length, 1);
  assert.equal(impactosAtivos([e], 5000, "run").length, 0);
  assert.equal(impactosAtivos([e], 3000, "outra").length, 0);
  assert.equal(
    impactosAtivos([{ ...e, resolvido_em: new Date(2500) }], 3000, "run")
      .length,
    0,
  );
});
test("atrasos não se somam, pane afeta só o veículo alvo e GPS original fica intacto", () => {
  const predictions = [
    base,
    { ...base, id_veiculo: "bus2" },
    { ...base, id_veiculo: "bus3", shape_id: "outro" },
  ];
  const before = structuredClone(predictions);
  const adjusted = aplicarImpactos(predictions, [
    impacto,
    { ...impacto, codigo: "pane", atraso_min: 18, veiculo_alvo: "bus2" },
  ]);
  assert.equal(
    adjusted.find((p) => p.id_veiculo === "bus1")!.atraso_simulado_min,
    12,
  );
  assert.equal(
    adjusted.find((p) => p.id_veiculo === "bus2")!.atraso_simulado_min,
    18,
  );
  assert.equal(
    adjusted.find((p) => p.id_veiculo === "bus3")!.atraso_simulado_min,
    0,
  );
  assert.equal(
    adjusted.find((p) => p.id_veiculo === "bus2")!.chegada_prevista,
    base.chegada_prevista + 18 * 60000,
  );
  assert.deepEqual(predictions, before);
  assert.equal(
    aplicarImpactos(predictions, [])[0].chegada_prevista,
    base.chegada_prevista,
  );
  for (const c of CENARIOS_DEMO) {
    assert.ok(c.texto_aviso.startsWith("Simulação:"));
    assert.ok(c.texto_aviso.length <= 160);
  }
});
