import assert from "node:assert/strict";
import { test } from "node:test";
import { buscarNoGtfs, intervaloProgramado, rotas } from "./rotas";
import type { Padrao, Rede } from "./types";
const stops = [
  { stop_id: "A", nome: "Origem", lat: -22.9, lon: -43.1 },
  { stop_id: "B", nome: "Troca", lat: -22.91, lon: -43.1 },
  { stop_id: "C", nome: "Destino", lat: -22.92, lon: -43.1 },
  { stop_id: "D", nome: "Outra troca", lat: -22.9105, lon: -43.1 },
];
const calendar = {
  id: "sab",
  inicio: "20260101",
  fim: "20261231",
  dias: [0, 0, 0, 0, 0, 0, 1],
  excecoes: {},
};
const pattern = (id: string, pontos: string[]): Padrao => ({
  id,
  route_id: id,
  linha: id,
  sentido: "0",
  destino: "Destino",
  viagem: id,
  pontos: pontos.map((id, i) => ({ id, offset: i * 300 })),
  frequencias: [{ servico: "sab", inicio: 0, fim: 86400, intervalo: 600 }],
});
const at = new Date("2026-11-21T13:35:00Z");
test("todas as combinações diretas e com uma troca respeitam a sequência", () => {
  const rede: Rede = {
    pontos: stops,
    calendarios: [calendar],
    padroes: [
      pattern("1", ["A", "B", "C"]),
      pattern("2", ["A", "B"]),
      pattern("3", ["D", "C"]),
      pattern("reversa", ["C", "A"]),
    ],
  };
  const result = rotas(rede, "A", { ...stops[2], origem: "GTFS" }, at);
  assert(result.some((r) => r.id === "1"));
  assert(result.some((r) => r.id === "2>3"));
  assert(!result.some((r) => r.id === "reversa"));
  const t = result.find((r) => r.id === "2>3")!.baldeacao!;
  assert(t.caminhada_m > 40 && t.caminhada_m < 70);
  assert.equal(t.embarque.stop_id, "D");
  assert.equal(new Set(result.map((r) => r.id)).size, result.length);
});
test("não sugere troca distante, serviço inativo ou caminhada acima do limite", () => {
  const rede: Rede = {
    pontos: stops.map((p) => (p.stop_id === "D" ? { ...p, lat: -23 } : p)),
    calendarios: [calendar],
    padroes: [pattern("2", ["A", "B"]), pattern("3", ["D", "C"])],
  };
  assert.equal(rotas(rede, "A", { ...stops[2], origem: "GTFS" }, at).length, 0);
  assert.equal(
    intervaloProgramado(rede.padroes[0], 0, new Date("2026-11-22T13:00:00Z"), [
      calendar,
    ]),
    null,
  );
});
test("GTFS depois da meia-noite usa calendário do dia de serviço e exceções", () => {
  const p = pattern("noite", ["A", "B"]);
  p.frequencias = [
    { servico: "sab", inicio: 23 * 3600, fim: 26 * 3600, intervalo: 1200 },
  ];
  assert.equal(
    intervaloProgramado(p, 0, new Date("2026-11-22T04:00:00Z"), [calendar])
      ?.minimo_min,
    20,
  );
  assert.equal(
    intervaloProgramado(p, 0, new Date("2026-11-22T04:00:00Z"), [
      { ...calendar, excecoes: { "20261121": 2 } },
    ]),
    null,
  );
});
test("circular preserva a segunda ocorrência de uma parada e busca ignora acento", () => {
  const rede: Rede = {
    pontos: stops,
    calendarios: [calendar],
    padroes: [pattern("circular", ["A", "B", "C", "A"])],
  };
  assert(
    rotas(rede, "C", { ...stops[0], origem: "GTFS" }, at).some(
      (r) => r.id === "circular",
    ),
  );
  assert.equal(
    buscarNoGtfs(
      { ...rede, pontos: [{ ...stops[0], nome: "Maracanã" }] },
      "maracana",
    ).length,
    1,
  );
});
