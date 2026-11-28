import { test } from "node:test";
import assert from "node:assert/strict";
import type { ImpactoDemo } from "@/lib/demo/cenarios";
import type { Prediction } from "@/lib/motor/types";
import type { Padrao, Rede } from "./types";
import { montarPainelPonto } from "./painel-ponto";

const agora = Date.parse("2026-11-21T14:00:00Z");
const stopId = "ponto";
const pattern = (linha: string, intervalo = 600): Padrao => ({
  id: `${linha}|0`,
  route_id: linha,
  linha,
  sentido: "0",
  destino: "Centro",
  viagem: `viagem-${linha}`,
  pontos: [
    { id: stopId, offset: 0 },
    { id: "final", offset: 1200 },
  ],
  frequencias: [
    { servico: "sabado", inicio: 11 * 3600 + 300, fim: 12 * 3600, intervalo },
  ],
});
const network = (...padroes: Padrao[]): Rede => ({
  pontos: [],
  padroes,
  calendarios: [
    {
      id: "sabado",
      inicio: "20260101",
      fim: "20261231",
      dias: [0, 0, 0, 0, 0, 0, 1],
      excecoes: {},
    },
  ],
});
const gps = (id: string, minutos: number, servico = "483"): Prediction => ({
  id_veiculo: id,
  servico,
  destino: "Penha",
  shape_id: "ca49",
  stop_id: stopId,
  feita_em: agora,
  chegada_prevista: agora + minutos * 60_000,
  metodo: "historico_por_faixa",
  amostras: 4,
});
const accident: ImpactoDemo = {
  evento_id: 1,
  mock: true,
  codigo: "acidente",
  titulo: "Acidente no entorno",
  resumo: "Cenário fictício",
  rodada: "rodada",
  origem: "sintetica",
  ocorrido_em: agora,
  disponivel_em: agora,
  observado_ate: agora,
  fim_em: agora + 20 * 60_000,
  atraso_min: 12,
  stop_id: stopId,
  servico: "483",
  shape_id: "ca49",
  veiculo_alvo: null,
  texto_aviso: "Simulação: acidente.",
  ressalva: "Cenário fictício",
};

test("lista todas as chegadas de 0 a 20 min, ordenadas e sem corte de oito ônibus", () => {
  const previsoes = Array.from({ length: 11 }, (_, i) =>
    gps(`bus-${i}`, i * 2),
  ).reverse();
  previsoes.push(gps("passado", -1), gps("depois", 20.01));
  const result = montarPainelPonto({ stopId, agora, previsoes, rede: null });
  assert.equal(result.chegadas.length, 11);
  assert.equal(result.chegadas[0].chegada_prevista, agora);
  assert.equal(result.chegadas.at(-1)!.chegada_prevista, agora + 20 * 60_000);
  assert.ok(result.chegadas.every((p) => p.fonte === "gps"));
  assert.equal(result.cadastro_disponivel, false);
});

test("completa linhas sem GPS com frequências do ponto, sem substituir GPS atrasado", () => {
  const sameLine = { ...pattern("483"), destino: "Penha" };
  const wrongStop = { ...pattern("999"), pontos: [{ id: "outro", offset: 0 }] };
  const result = montarPainelPonto({
    stopId,
    agora,
    previsoes: [{ ...gps("atrasado", 14), atraso_simulado_min: 12 }],
    rede: network(pattern("100"), pattern("415", 900), sameLine, wrongStop),
    impactos: [accident],
  });
  assert.deepEqual(
    result.chegadas.map((p) => p.servico),
    ["100", "415", "483", "100", "415"],
  );
  assert.equal(
    result.chegadas.find((p) => p.servico === "483")!.chegada_prevista,
    agora + 14 * 60_000,
  );
  assert.ok(
    result.chegadas
      .filter((p) => p.servico !== "483")
      .every((p) => p.fonte === "frequencia_gtfs" && p.id_veiculo === null),
  );
  const outside = montarPainelPonto({
    stopId,
    agora,
    previsoes: [gps("atrasado", 25)],
    rede: network(sameLine),
    impactos: [accident],
  });
  assert.equal(
    outside.chegadas.length,
    0,
    "GPS fora da janela não pode ser trocado por programação pontual",
  );
  assert.equal(
    outside.alertas_simulados.length,
    1,
    "O alerta continua visível mesmo sem chegada dentro da janela",
  );
  assert.equal(
    outside.alertas_simulados[0].proxima_chegada,
    agora + 25 * 60_000,
    "O aviso informa quando a chegada afetada ficou fora da janela",
  );
});

test("respeita calendário, exceções, limite exclusivo da faixa e deduplica slots coincidentes", () => {
  const p = pattern("100");
  p.frequencias[0].fim = 11 * 3600 + 900;
  p.frequencias.push(
    { ...p.frequencias[0] },
    { ...p.frequencias[0], intervalo: 0 },
  );
  const rede = network(p);
  let result = montarPainelPonto({ stopId, agora, previsoes: [], rede });
  assert.equal(result.chegadas.length, 1);
  rede.calendarios[0].excecoes["20261121"] = 2;
  result = montarPainelPonto({ stopId, agora, previsoes: [], rede });
  assert.equal(result.chegadas.length, 0);
  rede.calendarios[0].dias.fill(0);
  rede.calendarios[0].excecoes["20261121"] = 1;
  assert.equal(
    montarPainelPonto({ stopId, agora, previsoes: [], rede }).chegadas.length,
    1,
  );
});

test("usa o dia de serviço anterior após meia-noite e mantém o offset do ponto", () => {
  const p = pattern("100");
  p.pontos[0].offset = 300;
  p.frequencias = [
    {
      servico: "sabado",
      inicio: 23 * 3600 + 50 * 60,
      fim: 25 * 3600,
      intervalo: 600,
    },
  ];
  const midnight = Date.parse("2026-11-22T03:01:00Z");
  const result = montarPainelPonto({
    stopId,
    agora: midnight,
    previsoes: [],
    rede: network(p),
  });
  assert.deepEqual(
    result.chegadas.map((p) => new Date(p.chegada_prevista).toISOString()),
    ["2026-11-22T03:05:00.000Z", "2026-11-22T03:15:00.000Z"],
  );
});

test("atraso de acidente também ajusta a frequência, mas pane de um veículo não afeta a linha inteira", () => {
  const rede = network(pattern("483"), pattern("100"));
  const result = montarPainelPonto({
    stopId,
    agora,
    previsoes: [],
    rede,
    impactos: [accident],
  });
  assert.equal(
    result.chegadas.find((p) => p.servico === "483")!.chegada_prevista,
    agora + 17 * 60_000,
  );
  assert.equal(
    result.chegadas.find((p) => p.servico === "100")!.atraso_simulado_min,
    0,
  );
  const pane = { ...accident, codigo: "pane" as const, veiculo_alvo: "bus" };
  const other = montarPainelPonto({
    stopId,
    agora,
    previsoes: [],
    rede,
    impactos: [pane],
  });
  assert.ok(other.chegadas.every((p) => p.atraso_simulado_min === 0));
});

test("não apresenta alerta vencido, futuro, de outro ponto ou duplicado de aviso publicado", () => {
  const result = montarPainelPonto({
    stopId,
    agora,
    previsoes: [],
    rede: null,
    impactos: [
      accident,
      { ...accident, evento_id: 2, fim_em: agora },
      { ...accident, evento_id: 3, disponivel_em: agora + 1 },
      { ...accident, evento_id: 4, stop_id: "outro" },
    ],
  });
  assert.deepEqual(
    result.alertas_simulados.map((a) => a.id),
    [1],
  );
  const published = montarPainelPonto({
    stopId,
    agora,
    previsoes: [],
    rede: null,
    impactos: [accident],
    eventosPublicados: [1],
  });
  assert.equal(published.alertas_simulados.length, 0);
});
