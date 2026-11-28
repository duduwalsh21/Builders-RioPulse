export const PONTO_DEMO = "2020O00082C0";
export const PERFIS_DEMO = {
  passageiro: {
    nome: "Eduardo",
    email: "eduardo@demo.local",
    senha: "demo123",
    destino: `/p/${PONTO_DEMO}`,
    titulo: "Passageiro",
  },
  prefeitura: {
    nome: "Marina",
    email: "prefeitura@demo.local",
    senha: "demo123",
    destino: "/",
    titulo: "Prefeitura",
  },
} as const;
export type PapelDemo = keyof typeof PERFIS_DEMO;
export type PerfilDemo = { papel: PapelDemo; nome: string; email: string };
