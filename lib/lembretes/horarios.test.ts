import { test } from "node:test";
import assert from "node:assert/strict";
import {
  avaliarAgendas,
  diaNoRio,
  horarioNoRio,
  type Agenda,
  type EtapaEnviada,
} from "./horarios";
import type { Rede } from "@/lib/transporte/types";
import type { ChegadaPainel } from "@/lib/transporte/painel-ponto";

const agenda: Agenda = {
  id: 1,
  stop_id: "ponto",
  linhas: ["100"],
  horario: "11:00",
  ativo: true,
};
const rede: Rede = {
  pontos: [],
  calendarios: [
    {
      id: "diario",
      inicio: "20260101",
      fim: "20261231",
      dias: [1, 1, 1, 1, 1, 1, 1],
      excecoes: {},
    },
  ],
  padroes: ["100", "483"].map((linha) => ({
    id: linha,
    route_id: linha,
    linha,
    sentido: "0",
    destino: "Centro",
    viagem: linha,
    pontos: [{ id: "ponto", offset: 0 }],
    frequencias: [{ servico: "diario", inicio: 0, fim: 86400, intervalo: 600 }],
  })),
};
const instante = (h: string, dia = "2026-11-21") => horarioNoRio(dia, h);
const evaluate = (
  hora: string,
  enviadas: EtapaEnviada[] = [],
  extra: Partial<Parameters<typeof avaliarAgendas>[0]> = {},
) =>
  avaliarAgendas({
    agendas: [agenda],
    enviadas,
    agora: instante(hora),
    rede,
    gps: new Map(),
    ...extra,
  });

test("emite etapas de 30 e 15 min uma vez, sem reiniciar a contagem no polling", () => {
  assert.equal(evaluate("10:29").length, 0);
  const first = evaluate("10:30");
  assert.equal(first.length, 1);
  assert.equal(first[0].antecedencia_min, 30);
  assert.equal(first[0].chegada_prevista.getTime(), instante("11:00"));
  assert.equal(first[0].fonte, "frequencia_gtfs");
  assert.equal(evaluate("10:35", first).length, 0);
  const second = evaluate("10:45", first);
  assert.equal(second[0].antecedencia_min, 15);
  assert.equal(second[0].referencia_id, first[0].referencia_id);
  assert.equal(evaluate("10:50", [...first, ...second]).length, 0);
  assert.equal(evaluate("11:01", first).length, 0);
});

test("aviso segue a chegada estimada após o horário, não o horário digitado sozinho", () => {
  const changed = { ...agenda, horario: "11:03" };
  assert.equal(evaluate("10:33", [], { agendas: [changed] }).length, 0);
  const result = evaluate("10:40", [], { agendas: [changed] });
  assert.equal(result[0].chegada_prevista.getTime(), instante("11:10"));
  assert.equal(result[0].antecedencia_min, 30);
});

test("linhas de baixa frequência também recebem os dois avisos, mesmo depois de uma hora de espera", () => {
  const sparse = structuredClone(rede);
  sparse.padroes[0].frequencias = [
    {
      servico: "diario",
      inicio: 12 * 3600 + 30 * 60,
      fim: 23 * 3600,
      intervalo: 4800,
    },
  ];
  const first = evaluate("12:00", [], { rede: sparse });
  assert.equal(first[0].chegada_prevista.getTime(), instante("12:30"));
  assert.equal(first[0].antecedencia_min, 30);
  assert.equal(
    evaluate("12:15", first, { rede: sparse })[0].antecedencia_min,
    15,
  );
});

test("abertura tardia entrega só 15 min; sem linha, ponto ou serviço ativo não inventa chegada", () => {
  assert.deepEqual(
    evaluate("10:50").map((n) => n.antecedencia_min),
    [15],
  );
  assert.equal(
    evaluate("10:30", [], { agendas: [{ ...agenda, ativo: false }] }).length,
    0,
  );
  assert.equal(
    evaluate("10:30", [], { agendas: [{ ...agenda, stop_id: "outro" }] })
      .length,
    0,
  );
  assert.equal(
    evaluate("10:30", [], { agendas: [{ ...agenda, linhas: ["999"] }] }).length,
    0,
  );
  const semServico = structuredClone(rede);
  semServico.calendarios[0].excecoes["20261121"] = 2;
  assert.equal(evaluate("10:30", [], { rede: semServico }).length, 0);
});

test("repete diariamente e separa cada linha e agenda", () => {
  const agendas = [agenda, { ...agenda, id: 2, linhas: ["100", "483"] }];
  const today = evaluate("10:30", [], { agendas });
  assert.equal(today.length, 3);
  const tomorrow = evaluate("10:30", today, {
    agendas,
    agora: instante("10:30", "2026-11-22"),
  });
  assert.equal(tomorrow.length, 3);
  assert.ok(tomorrow.every((n) => n.dia_servico === "2026-11-22"));
});

test("avisa na véspera de uma chegada após meia-noite, no fuso do Rio", () => {
  const result = evaluate("23:40", [], {
    agendas: [{ ...agenda, horario: "00:10" }],
  });
  assert.equal(result.length, 1);
  assert.equal(result[0].dia_servico, "2026-11-22");
  assert.equal(
    result[0].chegada_prevista.getTime(),
    instante("00:10", "2026-11-22"),
  );
  assert.equal(diaNoRio(Date.parse("2026-11-22T02:40:00Z")), "2026-11-21");
});

test("GPS é preferido quando corresponde à chegada; aviso seguinte mantém o veículo escolhido", () => {
  const bus: ChegadaPainel = {
    id: "gps:bus-a",
    servico: "100",
    destino: "Centro",
    fonte: "gps",
    id_veiculo: "bus-a",
    chegada_prevista: instante("11:02"),
    atraso_simulado_min: 0,
  };
  const first = evaluate("10:32", [], { gps: new Map([["ponto", [bus]]]) });
  assert.equal(first[0].fonte, "gps");
  const atrasado = { ...bus, chegada_prevista: instante("11:06") };
  assert.equal(
    evaluate("10:47", first, { gps: new Map([["ponto", [atrasado]]]) }).length,
    0,
  );
  const second = evaluate("10:51", first, {
    gps: new Map([["ponto", [atrasado]]]),
  });
  assert.equal(second[0].antecedencia_min, 15);
  assert.equal(second[0].chegada_prevista.getTime(), instante("11:06"));
  assert.equal(
    evaluate("10:51", first, {
      gps: new Map([["ponto", [{ ...atrasado, id: "gps:bus-b" }]]]),
    }).length,
    0,
  );
});
