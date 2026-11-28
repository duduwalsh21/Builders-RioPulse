import { sql } from "drizzle-orm";
import type { EngineState, Cenario } from "@/lib/motor/types";
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

// Convenções: ids da Prefeitura (servico, stop_id, shape_id, id_veiculo) são sempre texto.
// Instantes são timestamptz em UTC. faixa_15min = minuto do dia no Rio no início da faixa (600 = 10h00).

const instante = () => timestamp({ withTimezone: true, mode: "date" });
const id = () => integer().primaryKey().generatedAlwaysAsIdentity();

// ---------------------------------------------------------------- enums

export const eventoTipo = pgEnum("evento_tipo", [
  "buraco",
  "comboio",
  "desvio",
  "sem_gps_validacoes",
  "sem_tracado_validacoes",
  "acidente_simulado",
  "lentidao_simulada",
  "pane_simulada",
]);
export const eventoStatus = pgEnum("evento_status", [
  "novo",
  "em_investigacao",
  "aguardando_operador",
  "publicado",
  "rejeitado",
  "expirado",
  "encerrado_sem_aviso",
]);
export const decisaoAcao = pgEnum("decisao_acao", [
  "aceitou",
  "ajustou",
  "rejeitou",
]);
export const avisoStatus = pgEnum("aviso_status", [
  "ativo",
  "encerrado",
  "expirado",
]);
export const lembreteStatus = pgEnum("lembrete_status", [
  "ativo",
  "disparado",
  "cancelado",
]);

// ---------------------------------------------------------------- dados da Prefeitura

export const linha = pgTable("linha", {
  servico: text().primaryKey(),
  nome: text().notNull(),
  route_id: text(),
});

/** Um ponto do traçado, com a distância acumulada ao longo dele, em metros. */
export type PontoGeometria = { lat: number; lon: number; d: number };

export const trajeto = pgTable("trajeto", {
  shape_id: text().primaryKey(),
  servico: text()
    .notNull()
    .references(() => linha.servico),
  direction_id: smallint(),
  destino: text().notNull(),
  comprimento_m: doublePrecision().notNull(),
  geometria: jsonb().$type<PontoGeometria[]>().notNull(),
});

export const ponto = pgTable("ponto", {
  stop_id: text().primaryKey(),
  nome: text().notNull(),
  lat: doublePrecision().notNull(),
  lon: doublePrecision().notNull(),
});

// Chave (shape_id, sequencia): o traçado circular da 863 começa e termina no mesmo ponto.
export const pontoTrajeto = pgTable(
  "ponto_trajeto",
  {
    shape_id: text()
      .notNull()
      .references(() => trajeto.shape_id),
    sequencia: integer().notNull(),
    stop_id: text()
      .notNull()
      .references(() => ponto.stop_id),
    distancia_m: doublePrecision().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.shape_id, t.sequencia] }),
    index("ponto_trajeto_stop_idx").on(t.stop_id),
  ],
);

export const veiculo = pgTable("veiculo", {
  id_veiculo: text().primaryKey(),
});

// Guarda também registros ruins (relógio errado, reenvio); o motor filtra.
// Regra de disponibilidade em T: datetime < T AND minuto_utc < date_trunc('minute', T).
export const registroGps = pgTable(
  "registro_gps",
  {
    id: id(),
    id_veiculo: text()
      .notNull()
      .references(() => veiculo.id_veiculo),
    servico: text(),
    shape_id: text(),
    lat: doublePrecision().notNull(),
    lon: doublePrecision().notNull(),
    velocidade: real(),
    datetime: instante().notNull(),
    minuto_utc: instante().notNull(),
  },
  (t) => [
    index("registro_gps_minuto_idx").on(t.minuto_utc),
    index("registro_gps_veiculo_datetime_idx").on(t.id_veiculo, t.datetime),
  ],
);

// ---------------------------------------------------------------- calculado pelo motor

export const passagem = pgTable(
  "passagem",
  {
    id: id(),
    id_veiculo: text()
      .notNull()
      .references(() => veiculo.id_veiculo),
    stop_id: text()
      .notNull()
      .references(() => ponto.stop_id),
    shape_id: text()
      .notNull()
      .references(() => trajeto.shape_id),
    volta: integer().notNull(),
    sequencia: integer().notNull(),
    rodada_id: text().notNull(),
    instante: instante().notNull(),
    disponivel_em: instante().notNull(),
  },
  (t) => [
    unique("passagem_unica").on(
      t.rodada_id,
      t.id_veiculo,
      t.shape_id,
      t.volta,
      t.sequencia,
    ),
    index("passagem_ponto_idx").on(t.stop_id, t.shape_id, t.instante),
  ],
);

// Do histórico de 07/11 e 14/11. Faixa = faixa da passagem no ponto de origem.
export const tempoTrecho = pgTable(
  "tempo_trecho",
  {
    shape_id: text()
      .notNull()
      .references(() => trajeto.shape_id),
    de_stop: text().notNull(),
    para_stop: text().notNull(),
    faixa_15min: smallint().notNull(),
    mediana_s: integer().notNull(),
    amostras: integer().notNull(),
  },
  (t) => [
    primaryKey({
      columns: [t.shape_id, t.de_stop, t.para_stop, t.faixa_15min],
    }),
  ],
);

// Do histórico de 07/11 e 14/11. Faixa = faixa da passagem que fecha o intervalo.
export const intervaloTipico = pgTable(
  "intervalo_tipico",
  {
    stop_id: text().notNull(),
    shape_id: text()
      .notNull()
      .references(() => trajeto.shape_id),
    faixa_15min: smallint().notNull(),
    mediana_s: integer().notNull(),
    amostras: integer().notNull(),
  },
  (t) => [primaryKey({ columns: [t.stop_id, t.shape_id, t.faixa_15min] })],
);

// ---------------------------------------------------------------- operação

// `chave` é montada pelo detector e impede eventos duplicados (um unique em colunas
// anuláveis não deduplicaria no Postgres). Insira com ON CONFLICT DO NOTHING.
export const evento = pgTable(
  "evento",
  {
    id: id(),
    chave: text().notNull().unique(),
    rodada_id: text().notNull(),
    origem: text().notNull().default("real"),
    elegivel_ia: boolean().notNull().default(false),
    resolvido_em: instante(),
    tipo: eventoTipo().notNull(),
    servico: text().references(() => linha.servico),
    shape_id: text().references(() => trajeto.shape_id),
    stop_id: text().references(() => ponto.stop_id),
    id_veiculo: text().references(() => veiculo.id_veiculo),
    /** Hora simulada da detecção. */
    detectado_em: instante().notNull(),
    evidencia: jsonb().notNull(),
    confianca_regra: real().notNull(),
    regra: text().notNull(),
    status: eventoStatus().notNull().default("novo"),
    criado_em: instante().notNull().defaultNow(),
  },
  (t) => [index("evento_status_idx").on(t.status, t.detectado_em)],
);

export const investigacao = pgTable("investigacao", {
  id: id(),
  evento_id: integer()
    .notNull()
    .unique()
    .references(() => evento.id, { onDelete: "cascade" }),
  modelo: text().notNull(),
  status: text().notNull().default("em_andamento"),
  erro: text(),
  as_of: instante(),
  consumo: jsonb(),
  contexto: jsonb(),
  dossie: jsonb(),
  cursor: integer().notNull().default(0),
  passos: jsonb()
    .notNull()
    .default(sql`'[]'::jsonb`),
  diagnostico: text(),
  confianca: real(),
  recomendacao: text(),
  texto_sugerido: text(),
  pontos_sugeridos: jsonb().$type<string[]>(),
  alternativa: text(),
  iniciada_em: instante().notNull().defaultNow(),
  concluida_em: instante(),
  /** Hora simulada em que o dossiê ficou pronto (coluna avaliado_em do decisoes.csv). */
  avaliado_em_simulado: instante(),
});

export const decisao = pgTable("decisao", {
  id: id(),
  evento_id: integer()
    .notNull()
    .unique()
    .references(() => evento.id, { onDelete: "cascade" }),
  acao: decisaoAcao().notNull(),
  publicar: boolean().notNull().default(false),
  texto_final: text(),
  operador: text().notNull(),
  decidido_em_simulado: instante().notNull(),
  decidido_em_real: instante().notNull().defaultNow(),
});

export const aviso = pgTable("aviso", {
  id: id(),
  evento_id: integer()
    .notNull()
    .unique()
    .references(() => evento.id, { onDelete: "cascade" }),
  texto: text().notNull(),
  servico: text()
    .notNull()
    .references(() => linha.servico),
  /** Horas simuladas. */
  valido_de: instante().notNull(),
  valido_ate: instante(),
  status: avisoStatus().notNull().default("ativo"),
});

export const avisoPonto = pgTable(
  "aviso_ponto",
  {
    aviso_id: integer()
      .notNull()
      .references(() => aviso.id, { onDelete: "cascade" }),
    stop_id: text()
      .notNull()
      .references(() => ponto.stop_id),
  },
  (t) => [
    primaryKey({ columns: [t.aviso_id, t.stop_id] }),
    index("aviso_ponto_stop_idx").on(t.stop_id),
  ],
);

// ---------------------------------------------------------------- passageiro

export const usuario = pgTable("usuario", {
  id: id(),
  nome: text().notNull(),
  criado_em: instante().notNull().defaultNow(),
});

export const lembrete = pgTable("lembrete", {
  id: id(),
  usuario_id: integer()
    .notNull()
    .references(() => usuario.id, { onDelete: "cascade" }),
  stop_id: text()
    .notNull()
    .references(() => gtfsPonto.stop_id),
  servico: text().notNull(),
  rodada_id: text(),
  antecedencia_min: integer().notNull(),
  status: lembreteStatus().notNull().default("ativo"),
  criado_em: instante().notNull().defaultNow(),
  disparado_em: instante(),
});

export const mensagem = pgTable("mensagem", {
  id: id(),
  usuario_id: integer()
    .notNull()
    .references(() => usuario.id, { onDelete: "cascade" }),
  /** user | assistant | tool */
  papel: text().notNull(),
  conteudo: text().notNull(),
  ferramentas: jsonb(),
  stop_id: text(),
  rodada_id: text(),
  criada_em: instante().notNull().defaultNow(),
});

// ---------------------------------------------------------------- relógio global (linha única)

// Hora simulada = pausado ? inicio_simulado : inicio_simulado + (agora - inicio_real) * velocidade
export const relogio = pgTable(
  "relogio",
  {
    id: smallint().primaryKey().default(1),
    inicio_real: instante().notNull(),
    inicio_simulado: instante().notNull(),
    velocidade: real().notNull().default(1),
    pausado: boolean().notNull().default(true),
    rodada_id: text().notNull().default("inicial"),
    cenario: text().$type<Cenario>().notNull().default("real"),
    processado_ate: instante()
      .notNull()
      .default(sql`'2026-11-21T13:00:00Z'::timestamptz`),
    estado: jsonb().$type<EngineState>(),
  },
  (t) => [check("relogio_linha_unica", sql`${t.id} = 1`)],
);

// Entradas sintéticas imutáveis: o replay expõe somente disponivel_em <= as_of.
export const validacaoSintetica = pgTable(
  "validacao_sintetica",
  {
    id: text().primaryKey(),
    id_veiculo: text().notNull(),
    servico: text().notNull(),
    stop_id: text().notNull(),
    cartao: text().notNull(),
    ocorrido_em: instante().notNull(),
    disponivel_em: instante().notNull(),
    origem: text().notNull().default("sintetica"),
    semente: text().notNull(),
  },
  (t) => [
    index("validacao_disponivel_idx").on(t.disponivel_em),
    index("validacao_veiculo_idx").on(t.id_veiculo, t.disponivel_em),
  ],
);

export const falhaSintetica = pgTable("falha_sintetica", {
  id: text().primaryKey(),
  id_veiculo: text().notNull(),
  tipo: text().notNull(),
  inicio: instante().notNull(),
  fim: instante().notNull(),
});

export const cartaoDemo = pgTable("cartao_demo", {
  id: text().primaryKey(),
  usuario_id: integer()
    .notNull()
    .references(() => usuario.id),
  consentido_em: instante(),
  preferencia_linha: text().notNull().default("483"),
  preferencia_ponto: text().notNull().default("2020O00082C0"),
});

export const consumoIa = pgTable("consumo_ia", {
  dia: text().primaryKey(),
  investigacoes: integer().notNull().default(0),
  chamadas: integer().notNull().default(0),
  tokens: integer().notNull().default(0),
  lease_ate: instante(),
  lease_token: text(),
});

// Rede municipal compacta; nunca persiste stop_times completo.
export const gtfsPonto = pgTable("gtfs_ponto", {
  stop_id: text().primaryKey(),
  nome: text().notNull(),
  lat: real().notNull(),
  lon: real().notNull(),
});
export const gtfsPadrao = pgTable("gtfs_padrao", {
  id: text().primaryKey(),
  dados: jsonb().$type<import("../transporte/types").Padrao>().notNull(),
});
export const gtfsCalendario = pgTable("gtfs_calendario", {
  id: text().primaryKey(),
  dados: jsonb().$type<import("../transporte/types").Calendario>().notNull(),
});
export const geocache = pgTable("geocache", {
  chave: text().primaryKey(),
  resultado: jsonb().$type<import("../transporte/types").Destino[]>().notNull(),
  criado_em: instante().notNull().defaultNow(),
});
export const propostaLembrete = pgTable("proposta_lembrete", {
  id: text().primaryKey(),
  usuario_id: integer()
    .notNull()
    .references(() => usuario.id),
  rodada_id: text().notNull(),
  stop_id: text()
    .notNull()
    .references(() => gtfsPonto.stop_id),
  servico: text().notNull(),
  antecedencia_min: integer().notNull(),
  expira_em: instante().notNull(),
  confirmado_em: instante(),
  lembrete_id: integer().references(() => lembrete.id, {
    onDelete: "set null",
  }),
});

// Agenda diária do passageiro; separada dos lembretes avulsos propostos no chat.
export const agendaLembrete = pgTable(
  "agenda_lembrete",
  {
    id: id(),
    usuario_id: integer()
      .notNull()
      .references(() => usuario.id, { onDelete: "cascade" }),
    stop_id: text()
      .notNull()
      .references(() => gtfsPonto.stop_id),
    linhas: jsonb().$type<string[]>().notNull(),
    horario: text().notNull(),
    ativo: boolean().notNull().default(true),
    criado_em: instante().notNull().defaultNow(),
  },
  (t) => [index("agenda_usuario_idx").on(t.usuario_id)],
).enableRLS();

export const notificacaoLembrete = pgTable(
  "notificacao_lembrete",
  {
    id: id(),
    agenda_id: integer()
      .notNull()
      .references(() => agendaLembrete.id, { onDelete: "cascade" }),
    rodada_id: text().notNull(),
    dia_servico: text().notNull(),
    servico: text().notNull(),
    antecedencia_min: integer().notNull(),
    referencia_id: text().notNull(),
    chegada_prevista: instante().notNull(),
    fonte: text().$type<"gps" | "frequencia_gtfs">().notNull(),
    disparado_em: instante().notNull(),
    lido_em: instante(),
  },
  (t) => [
    unique("notificacao_etapa_unica").on(
      t.agenda_id,
      t.rodada_id,
      t.dia_servico,
      t.servico,
      t.antecedencia_min,
    ),
  ],
).enableRLS();
