export type Parada = {
  stop_id: string;
  nome: string;
  lat: number;
  lon: number;
};
export type Frequencia = {
  servico: string;
  inicio: number;
  fim: number;
  intervalo: number;
};
export type Padrao = {
  id: string;
  route_id: string;
  linha: string;
  sentido: string;
  destino: string;
  viagem: string;
  pontos: { id: string; offset: number }[];
  frequencias: Frequencia[];
};
export type Calendario = {
  id: string;
  inicio: string;
  fim: string;
  dias: number[];
  excecoes: Record<string, number>;
};
export type Rede = {
  pontos: Parada[];
  padroes: Padrao[];
  calendarios: Calendario[];
};
export type Destino = {
  nome: string;
  lat: number;
  lon: number;
  origem: "GTFS" | "OpenStreetMap";
  stop_id?: string;
};
export type Trecho = {
  padrao: string;
  linha: string;
  sentido: string;
  embarque: Parada;
  desembarque: Parada;
  indice: number;
  minutos_programados: number;
};
export type Rota = {
  id: string;
  linhas: string[];
  trechos: Trecho[];
  baldeacao: {
    desembarque: Parada;
    embarque: Parada;
    caminhada_m: number;
    caminhada_min: number;
  } | null;
  caminhada_inicial_m: number;
  caminhada_final_m: number;
  minutos_programados: number;
};
