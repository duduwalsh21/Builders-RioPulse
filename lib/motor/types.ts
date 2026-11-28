export type Origem = "real" | "sintetica" | "mista";
export type Cenario = "real" | "falhas_sinteticas";
export type Gps = {
  id: number;
  id_veiculo: string;
  servico: string | null;
  shape_id: string | null;
  lat: number;
  lon: number;
  datetime: number;
  minuto_utc: number;
};
export type Stop = { stop_id: string; nome: string; lat: number; lon: number };
export type Shape = {
  shape_id: string;
  servico: string;
  destino: string;
  pontos: { sequencia: number; stop_id: string; distancia_m: number }[];
  tracado: { x: number[]; y: number[]; d: number[] };
};
export type Typical = {
  mediana_s: number;
  amostras: number;
  faixa_15min: number;
};
export type Context = {
  shapes: Record<string, Shape>;
  stops: Record<string, Stop>;
  tempos: Record<string, Typical[]>;
  intervalos: Record<string, Typical[]>;
};
export type Passage = {
  chave: string;
  id_veiculo: string;
  shape_id: string;
  servico: string;
  stop_id: string;
  sequencia: number;
  volta: number;
  instante: number;
  disponivel_em: number;
};
export type Validation = {
  id: string;
  id_veiculo: string;
  servico: string;
  stop_id: string;
  cartao: string;
  ocorrido_em: number;
  disponivel_em: number;
  origem: "sintetica";
  semente: string;
};
export type Fault = {
  id: string;
  id_veiculo: string;
  tipo: "sem_gps" | "sem_tracado";
  inicio: number;
  fim: number;
};
export type Vehicle = {
  id: string;
  servico: string | null;
  shape: string | null;
  instante: number;
  recebido: number;
  lat: number;
  lon: number;
  along: number;
  off: number;
  volta: number;
  anterior: { instante: number; along: number; disponivel: number } | null;
  visitados: number[];
  recente: { t: number; d: number }[];
  foraDesde: number | null;
  foraRegistros: number;
  semShapeDesde: number | null;
  ruins: number;
  atrasados: number;
};
export type Evidence = {
  resumo: string;
  observado_ate: number;
  origem: Origem;
  [key: string]: unknown;
};
export type Candidate = {
  chave: string;
  tipo:
    | "buraco"
    | "comboio"
    | "desvio"
    | "sem_gps_validacoes"
    | "sem_tracado_validacoes";
  servico: string | null;
  shape_id: string | null;
  stop_id: string | null;
  id_veiculo: string | null;
  detectado_em: number;
  resolvido_em: number | null;
  confianca: number;
  elegivel_ia: boolean;
  origem: Origem;
  evidencia: Evidence;
  regra: string;
};
export type EngineState = {
  versao: 1;
  rodada: string;
  cenario: Cenario;
  processado: number;
  veiculos: Record<string, Vehicle>;
  passagens: Passage[];
  eventos: Record<string, Candidate>;
  validacoes: Validation[];
  ultimoGpsId: number;
  registros: number;
  descartados: number;
};
export type Prediction = {
  id_veiculo: string;
  servico: string;
  destino: string;
  shape_id: string;
  stop_id: string;
  feita_em: number;
  chegada_prevista: number;
  metodo: string;
  amostras: number;
};
