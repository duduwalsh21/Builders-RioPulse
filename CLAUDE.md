@AGENTS.md

# Rio Pulse + Ponto Vivo

Projeto do Builders Day Rio (hackathon de 28/11/2026, entrega às 17h30), trilha Prefeitura do Rio.
Um monitor de mobilidade com agentes de IA para a Prefeitura do Rio. Eduardo conduz a
implementação técnica com o assistente; não dividir o código entre P1/P2/P3.

## Escopo vigente e custo zero

- Somente demonstração, Vercel Hobby e Supabase Free. Usar IA SDK com adaptadores diretos
  Groq (principal) e Google/Gemini (reserva), somente em contas/modelos com cota gratuita.
  Não habilitar cobrança, AI Gateway pago, provedores pagos ou serviços extras.
- Configurar GROQ_API_KEY, GOOGLE_GENERATIVE_AI_API_KEY, LLM_PROVIDER, LLM_MODEL,
  LLM_FALLBACK_PROVIDER, LLM_FALLBACK_MODEL e LLM_FREE_TIER_CONFIRMED. Sem chave/modelo ou sem cota, manter
  evidências e decisão manual; não inventar uma investigação de IA.
- Limitar chamadas, tokens, tentativas e concorrência. Medir banco incluindo índices após
  carga e replay. Supabase Free tem 500 MB; manter margem e evitar carregar o histórico bruto.
- CSVs dos casos principal/adicional são opcionais na versão atual do README oficial.
  Validar previsão nos cinco exemplos; os 46% são referência do caso principal, não uma
  meta comparável diretamente a cada exemplo.

## Validações sintéticas (demonstração inspirada no Jaé)

- Não existe integração nem dado real do Jaé. Todos os cartões e embarques são fictícios.
  Identificar a origem sintética em banco, respostas, interface e README.
- Validações representam demanda simulada de embarques. Não inferir ocupação sem
  desembarques, ocupação inicial e capacidade; a primeira versão não promete lotação.
- Geração determinística, com semente e parâmetros documentados, a partir de passagens
  inferidas causalmente do GPS. Nunca usar o gabarito de 21/11 como entrada.
- O cenário de falha preserva o fluxo sintético e oculta GPS apenas do motor consumidor.
  GPS ausente/desatualizado e GPS sem shape válido são diagnósticos diferentes.
  Evidência sintética não confirma independentemente ocorrências reais.
- Registrar ocorrido_em e disponivel_em. Evidência derivada só fica visível após todos
  os registros necessários estarem disponíveis. A velocidade/polling não altera os dados.
- Usuário Eduardo com cartão fictício de demonstração e preferência pela 483 em Botafogo.
  A vinculação requer confirmação explícita na interface e é revogável.

## Ordem da implementação e invariantes

1. Corrigir sequências das passagens circulares, deduplicação por veículo e estado
   encerrado_sem_aviso. Acrescentar rodada, cursor, trava e horários de disponibilidade.
2. Motor puro compartilhado: passagens, previsão com fallback histórico, detector e replay.
3. Persistência e APIs: iniciar/pausar, 1–30×, reiniciar às 10h15 de 21/11; tick sem IA.
4. Camada sintética, ferramentas e triagem com limite de consumo; publicar somente por
   decisão autenticada do operador. Aceitar não_avisar encerra sem publicar.
5. Medir previsões, eventos, elegibilidade para IA, concorrência e reinício; documentar.

Reiniciar remove resultados da rodada anterior e invalida investigações pendentes. GPS,
GTFS, estatísticas históricas e templates sintéticos são entradas preservadas. Não usar
o importador destrutivo como reinício. O tick usa trava transacional e cursor persistido.
Toda investigação recebe rodada e as_of; resultados de rodadas antigas são descartados.
Registrar todos os candidatos, inclusive os que não atingem o limiar para investigação.
Limiares são configuráveis e justificados; nunca forçar eventos ao horário do roteiro.

O produto é um replay das 5 linhas de exemplo (629, 557, 483, 867, 863) no sábado 21/11/2026, das
10h às 11h30 do Rio, com um relógio simulado global. Um detector por regras encontra eventos
(buraco, comboio, desvio), um agente investigador monta um dossiê, o operador humano decide sempre,
e o aviso aprovado aparece no totem do ponto e no celular do passageiro.

O plano completo está em `Plano de construção — Rio Pulse + Ponto Vivo.md`.

## Stack

- Next.js 16 (App Router) full-stack em TypeScript, CSS próprio, ESLint.
- Postgres no Supabase, Drizzle ORM com o driver `postgres` (postgres-js 3.x). O cliente usa
  `prepare: false` porque o pooler de transação do Supabase não aceita prepared statements.
- Preparado para Vercel. Sem processo contínuo no servidor: a consulta de estado executa o tick e processa o
  que falta até a hora simulada.
- Agentes pela Vercel AI SDK, Groq e Google; provedores/modelos principal e reserva saem do env.
- Interface com o tema claro/escuro enviado por Eduardo: tokens em `app/theme.css`,
  estilos em `app/globals.css` e fontes locais em `public/fonts`. Preservar os tokens
  originais; ajustes de contraste usam variáveis semânticas derivadas. Consultar `DESIGN.md`.
- `/p/[stopId]` é a experiência de celular (chegadas, avisos e cartão fictício).
  A operação tem uma prévia de `/totem/[stopId]` e `/p/[stopId]` usando as rotas reais.
  Telas públicas mostram o horário simulado; controles de replay ficam na operação.
  Rascunhos de aviso permanecem locais ao dossiê até a aprovação autenticada.

## Estrutura de pastas

```
app/                  telas e rotas de API (App Router)
                        / (operação), /totem/[stopId], /p/[stopId], /api/*
lib/motor/            relógio, passagens, previsão, detector e helpers puros (geo.ts, tempo.ts)
lib/investigador.ts   Groq/Gemini, orçamento, snapshot causal e investigação
lib/operacao.ts       decisão humana e publicação transacional
lib/db/               schema.ts (Drizzle), index.ts (cliente), migrations/ (geradas)
scripts/              carga, seed, avaliação, medição e teste de integração locais
tools/organizadores/  scripts Python da Prefeitura, copiados sem alteração
data/                 cópia dos dados da Prefeitura (fora do git)
```

Os dados de origem ficam em `../builders-day-rio/mobilidade`, uma pasta irmã fora deste projeto.
Leia `README.md`, `DADOS.md` e `CHEGADAS.md` de lá antes de mexer em dados. O `data/` tem:
`exemplos/` inteiro, `historico/` só com 07/11 e 14/11 (GPS e chegadas), e
`referencias/gtfs_schedule.zip` e `referencias/modelo-*.csv`.

## Comandos

```bash
npm run dev            # app local
npm run db:generate    # gera migration a partir de lib/db/schema.ts
npm run db:migrate     # aplica as migrations no DATABASE_URL
npm run db:seed        # usuário de demonstração e linha do relógio (idempotente)
npm run db:atualizar    # carga idempotente sem apagar operação
npm run avaliar        # cinco exemplos + replay real e sintético
npm run db:size        # mede banco e índices
npm test               # invariantes do motor e histórico
npm run lint && npx tsc --noEmit && npm run build
```

Scripts e `drizzle.config.ts` leem o env com `@next/env` (`.env.local`, `.env`).

## Regras (valem para todo o projeto)

1. **Regra de disponibilidade:** um registro de GPS só pode ser usado na hora simulada T se
   `datetime < T` E `minuto_utc` < início do minuto de T.
   Em SQL: `datetime < T AND minuto_utc < date_trunc('minute', T)`.
2. Tempos e intervalos típicos vêm só do histórico de 07/11 e 14/11. O dia 21/11 é o dia da demo e
   nunca entra como histórico.
3. As chegadas observadas dos exemplos servem só para medir a previsão, nunca como entrada.
4. Nada fixo no código: tudo que aparece nas telas sai do motor naquele instante.
5. `servico`, `stop_id`, `shape_id` e `id_veiculo` são sempre texto (há zeros à esquerda).
6. O app no ar nunca lê arquivos de `data/`; importação, simulação e avaliação locais podem ler.
7. Não fazer commits; o time commita.

A tela atual usa um acesso compartilhado de operador, próprio de demonstração. Cartão
de Eduardo é fictício; o consentimento é explícito e revogável.

## Agentes (escopo solicitado por Eduardo)

- Investigador retomável: resumo primeiro, até cinco consultas ao motor, dossiê Zod,
  um evento por vez e uma investigação por evento. Persistir cada passo imediatamente.
  POST /api/investigacoes/proximo executa uma decisão de IA por chamada e retoma o cursor.
  Sem cota, preservar evidências e encaminhar ao operador como investigação incompleta.
- Assistente no celular: GTFS compacto da cidade, todas as combinações diretas e com
  uma troca dentro dos limites de caminhada documentados, calculadas em código.
  Só as cinco linhas do replay possuem previsão GPS; demais intervalos são programados.
- Geocodificação: nomes GTFS primeiro; Nominatim apenas por busca explícita, cache,
  identificação da aplicação, atribuição OpenStreetMap e limite global de 1 requisição/s.
- Conversas do usuário de demonstração persistidas. Lembretes só após Confirmar humano.
- /teste-agentes permite acompanhar investigação e conversar a partir de Botafogo.
- O teste às 10h35 deve registrar a ausência do buraco quando a regra ainda não disparou;
  a investigação real pode ser validada após o disparo às 11h00. Não antecipar evidências.

## Convenções

- Instantes são `timestamptz` em UTC. O Rio é UTC−3 fixo (sem horário de verão).
- `faixa_15min` = minuto do dia no Rio no início da faixa de 15 minutos (600 = 10h00, 615 = 10h15).
  Use `faixa15()` de `lib/motor/tempo.ts`.
- `intervalo_tipico` usa a faixa da passagem que fecha o intervalo. `tempo_trecho` usa a faixa da
  passagem no ponto de origem.
- A ordem dos pontos de um traçado é a de `ponto_trajeto.sequencia`, montada com o mesmo algoritmo
  de `chegadas_observadas.py` (`lib/motor/geo.ts`). A chave é `(shape_id, sequencia)` porque o
  traçado circular da 863 (`gdmu`) começa e termina no mesmo ponto.
- Hora simulada = `pausado ? inicio_simulado : inicio_simulado + (agora − inicio_real) × velocidade`
  (tabela `relogio`, linha única).
- Eventos não se repetem: o detector monta `evento.chave` (texto único) e insere com
  `ON CONFLICT DO NOTHING`.
- `registro_gps` guarda também os registros ruins (relógio errado, reenvio, mesmo veículo e
  `datetime` repetidos). O motor filtra; a ferramenta `qualidade_veiculo` precisa deles.

## Cenários e login fictícios (pedido atual)

- Login de demonstração com perfis Passageiro e Prefeitura, credenciais públicas fictícias,
  sessão assinada e distinção de permissões. Ativação explícita por DEMO_LOGIN=true.
  Não apresentar este fluxo como autenticação real. Totem continua público.
- Acidente no entorno, trânsito lento e pane são roteiros sintéticos ativados na operação.
  Evidências registram origem, rodada, ocorrido_em e disponivel_em; não são detecções GPS.
- O impacto é uma camada explícita de atraso simulado nas previsões exibidas, sem alterar
  GPS, histórico, passagens ou métricas oficiais do motor. Não fabricar confirmação de acidente.
- Se mais de um cenário afetar a mesma chegada, aplicar apenas o maior atraso (não somar).
  Ativação repetida é idempotente; encerrar ou reiniciar remove o impacto. Nunca publicar sozinho.
