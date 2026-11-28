import { test } from "node:test";
import assert from "node:assert/strict";
import { avancar, novoEstado, INICIO_DADOS, disponivelEm } from "./engine";
import { gerarValidacoes, aplicarFalha } from "./sintetico";
import { montaTracado } from "./geo";
import type { Context, Gps } from "./types";
import { calculaIntervaloTipico } from "../../scripts/preprocess";

const trace = montaTracado([
  { lat: -22.9, lon: -43.2 },
  { lat: -22.9, lon: -43.19 },
]);
const context: Context = {
  shapes: {
    s: {
      shape_id: "s",
      servico: "483",
      destino: "Teste",
      tracado: trace,
      pontos: [
        { sequencia: 0, stop_id: "repetido", distancia_m: 100 },
        { sequencia: 1, stop_id: "meio", distancia_m: 200 },
        { sequencia: 2, stop_id: "repetido", distancia_m: 300 },
      ],
    },
  },
  stops: {},
  tempos: {},
  intervalos: {},
};
function gps(id: number, second: number, meters: number, minute = 0): Gps {
  return {
    id,
    id_veiculo: "A",
    servico: "483",
    shape_id: "s",
    lat: -22.9,
    lon: -43.2 + (meters / trace.d.at(-1)!) * 0.01,
    datetime: INICIO_DADOS + second * 1000,
    minuto_utc: INICIO_DADOS + minute * 60_000,
  };
}
const records = [
  gps(1, 5, 0),
  gps(2, 25, 150),
  gps(3, 45, 250),
  gps(4, 65, 350, 1),
];

test("passagem só existe depois do recebimento dos dois registros", () => {
  const state = novoEstado("test");
  avancar(state, records, [], [], INICIO_DADOS + 30_000, context);
  assert.equal(state.passagens.length, 0);
  avancar(state, records, [], [], INICIO_DADOS + 60_000, context);
  assert.equal(state.passagens.length, 2);
  assert.ok(
    state.passagens.every((p) => p.disponivel_em === INICIO_DADOS + 60_000),
  );
  assert.equal(disponivelEm(gps(1, 90, 0)), INICIO_DADOS + 90_001);
});
test("parada repetida em uma volta conserva ocorrências por sequência", () => {
  const state = avancar(
    novoEstado("test"),
    records,
    [],
    [],
    INICIO_DADOS + 120_000,
    context,
  );
  const repeated = state.passagens.filter((p) => p.stop_id === "repetido");
  assert.equal(repeated.length, 2);
  assert.equal(repeated[0].volta, repeated[1].volta);
  assert.notEqual(repeated[0].chave, repeated[1].chave);
});
test("repetir tick e variar polling não muda o resultado", () => {
  const a = avancar(
      novoEstado("test"),
      records,
      [],
      [],
      INICIO_DADOS + 120_000,
      context,
    ),
    b = novoEstado("test");
  for (let t = 30_000; t <= 120_000; t += 30_000)
    avancar(b, records, [], [], INICIO_DADOS + t, context);
  assert.deepEqual(a, b);
  avancar(b, records, [], [], INICIO_DADOS + 120_000, context);
  assert.deepEqual(a, b);
});
test("geração sintética é determinística e respeita disponibilidade", () => {
  const state = avancar(
    novoEstado("test"),
    records,
    [],
    [],
    INICIO_DADOS + 120_000,
    context,
  );
  const a = gerarValidacoes(state.passagens),
    b = gerarValidacoes([...state.passagens].reverse());
  assert.deepEqual(a, b);
  assert.ok(
    a.every((v) => v.origem === "sintetica" && v.disponivel_em > v.ocorrido_em),
  );
});
test("sem traçado preserva posição; sem GPS remove somente o fluxo visível", () => {
  const fault = {
    id: "f",
    id_veiculo: "A",
    inicio: INICIO_DADOS,
    fim: INICIO_DADOS + 100_000,
  };
  assert.equal(
    aplicarFalha(records[0], [{ ...fault, tipo: "sem_gps" }], true),
    null,
  );
  assert.equal(
    aplicarFalha(records[0], [{ ...fault, tipo: "sem_tracado" }], true)
      ?.shape_id,
    null,
  );
  assert.equal(
    aplicarFalha(records[0], [{ ...fault, tipo: "sem_gps" }], false)?.shape_id,
    "s",
  );
});

test("GPS com hora futura e validações futuras não vazam para o estado", () => {
  const future = gps(1, 180, 150, 0);
  const state = avancar(
    novoEstado("test"),
    [future],
    [
      {
        id: "v",
        id_veiculo: "A",
        servico: "483",
        stop_id: "meio",
        cartao: "DEMO",
        ocorrido_em: INICIO_DADOS + 20_000,
        disponivel_em: INICIO_DADOS + 150_000,
        origem: "sintetica",
        semente: "teste",
      },
    ],
    [],
    INICIO_DADOS + 120_000,
    context,
  );
  assert.equal(Object.keys(state.veiculos).length, 0);
  assert.equal(state.validacoes.length, 0);
});

test("histórico ignora repetição A/B/A do mesmo veículo sem inventar intervalo", () => {
  const arrivals = [
    ["A", 0],
    ["B", 60],
    ["A", 120],
    ["C", 600],
  ].map(([id, t]) => ({
    dia: "2026-11-07",
    id_veiculo: String(id),
    shape_id: "s",
    idx: 1,
    stop_id: "x",
    t: INICIO_DADOS + Number(t) * 1000,
  }));
  const result = calculaIntervaloTipico(arrivals);
  assert.equal(result.mesmaPassagem, 1);
  assert.equal(result.linhas.find((r) => r.faixa_15min === -1)?.amostras, 2);
  assert.equal(result.linhas.find((r) => r.faixa_15min === -1)?.mediana_s, 300);
});
