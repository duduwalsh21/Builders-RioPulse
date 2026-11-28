# Rio Pulse + Ponto Vivo

Demonstração de mobilidade do Rio: um motor acompanha GPS real, encontra sinais de irregularidade e reúne evidências. O operador investiga e decide se publica um aviso. O passageiro vê previsões e avisos aprovados no ponto ou no celular.

**GPS real, embarques sintéticos. Não há integração com o Jaé.** Os embarques são hipóteses de demanda, não estimativa de lotação: faltam desembarques, ocupação inicial e capacidade dos veículos.

## Executar

Requisitos: Node 22 (fixado em `.nvmrc` e `package.json`), npm, PostgreSQL e Python 3 para a avaliação oficial. O app em produção não usa Python nem lê `data/`.

```bash
npm ci
cp .env.example .env.local  # só na primeira configuração; preserve um .env.local existente
# Preencha DATABASE_URL em .env.local.
npm run operador:configurar
npm run dados:preparar -- ../builders-day-rio/mobilidade
npm run db:migrate
npm run db:seed
npm run db:atualizar
npm run dev
```

Origem: **SMTR, Prefeitura do Rio de Janeiro**. Os arquivos vêm do [repositório oficial da trilha](https://github.com/jucmaluco/builders-day-rio/tree/main/mobilidade). Clone-o em uma pasta irmã ou passe o caminho da pasta `mobilidade` para `dados:preparar`. O script copia GTFS, cinco exemplos e chegadas históricas de 07 e 14/11. Não carrega o GPS histórico bruto no banco.

Abra [a operação](http://localhost:3000). Para a apresentação local, configure `DEMO_LOCAL=true` em `.env.local` e use `npm run dev`: os controles ficam disponíveis sem digitar senha. Esse modo só funciona fora de produção, com aplicação e banco em localhost, e rejeita comandos vindos de outra origem. Em ambientes protegidos, o acesso do apresentador fica em **Opções**, na faixa superior, e usa `OPERATOR_TOKEN`. A senha permanece apenas na memória da página.

A faixa acima da aplicação concentra play, pausa, horário, progresso e reinício. **Dar play** sempre inicia a 30×: uma hora de operação em dois minutos. O painel abaixo tem navegação lateral, indicadores calculados, fluxo de embarques explicitamente simulados, mapa interativo e fila de ocorrências. Abrir uma ocorrência pausa a reprodução para a revisão humana.

O mapa usa Leaflet e [OpenStreetMap](https://www.openstreetmap.org/copyright), sem chave de mapa. O fundo cartográfico precisa de internet; posições e trajetos vêm do banco local. Mostramos somente posições já disponíveis na simulação, registradas nos últimos cinco minutos. Filtrar uma linha desenha seu trajeto; os marcadores mostram veículo, destino e horário da posição.

- Operação: `/`.
- Ponto Vivo: `/totem/2020O00082C0`.
- Passageiro e cartão fictício de Eduardo: `/p/2020O00082C0`.

No menu **Ponto Vivo** da operação, escolha um ponto e alterne entre **Painel do ponto** e **Celular**. A prévia incorpora as rotas públicas reais, com o mesmo relógio e os mesmos avisos aprovados. É possível copiar o link ou abrir a tela em outra aba. Ao redigir um aviso, o dossiê mostra uma prévia identificada como ainda não publicada.

A tela do passageiro tem navegação **Meu ponto**, **Avisos** e **Meu cartão**, com próxima chegada em destaque e vínculo fictício revogável. Os controles do replay ficam na operação; celular e painel mostram a identificação da demonstração e o horário simulado. O vínculo continua limitado ao acesso de demonstração já existente; não há autenticação real de passageiro.

O seed cria Eduardo e o cartão fictício, inicialmente sem consentimento. O vínculo é ativado explicitamente pela interface e pode ser revogado; este perfil é compartilhado na demonstração, não um sistema real de autenticação de passageiros.

## Roteiro da demonstração

1. Comece com GPS real e clique em **483 · Botafogo**. O relógio inicia pausado às **10h15 de 21/11/2026**, horário do Rio; 10h–10h15 aquecem o estado.
2. Clique em **Dar play** na faixa superior. A velocidade é 30×. Por volta das **11h00** aparece o intervalo sem passagens da 483, sentido Penha. Abra a ocorrência para pausar e examinar o dossiê.
3. A IA, quando configurada, propõe diagnóstico e texto. Sem IA, leia a mesma evidência, redija o aviso e aprove. Também é possível encerrar sem aviso ou rejeitar.
4. Confira o aviso no Ponto Vivo. Ele vale por dez minutos **simulados**.
5. Retome até **11h19**, pause e confira o comboio de três veículos. A opção “Incluir resolvidas e decididas” mantém o histórico acessível.
6. Reinicie no cenário **GPS com falhas sintéticas**. Entre 10h30 e 10h50, um veículo perde o GPS visível e outro perde o traçado. As validações sintéticas continuam a partir do fluxo de referência.

Reiniciar apaga passagens, candidatos, investigações, decisões e avisos da rodada. Preserva GPS, GTFS, históricos, templates sintéticos, perfil/consentimento e orçamento diário da IA. O replay termina às 11h31, permitindo consumir o último lote de GPS. Sem visitantes não há cron: a próxima consulta processa o tempo transcorrido.

## Custo zero e configuração da IA

Use **Vercel Hobby** e **Supabase Free**, sem habilitar cobrança ou serviços adicionais. Hobby é destinado a uso pessoal/não comercial; esta entrega é uma demonstração. O limite de banco Free é 500 MB. Confira os termos das suas contas antes de publicar: [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Supabase Free](https://supabase.com/pricing).

A integração usa Vercel AI SDK com adaptadores diretos `@ai-sdk/groq` e `@ai-sdk/google`. Não usa AI Gateway nem as APIs pagas da OpenAI ou Anthropic. Em `.env.local`/Vercel:

```dotenv
LLM_PROVIDER=groq
LLM_MODEL=<modelo disponível na sua conta gratuita>
GROQ_API_KEY=<chave da conta gratuita>
LLM_FALLBACK_PROVIDER=google
LLM_FALLBACK_MODEL=<modelo Gemini com cota gratuita>
GOOGLE_GENERATIVE_AI_API_KEY=<chave de projeto sem faturamento>
LLM_FREE_TIER_CONFIRMED=true
```

Os modelos ficam vazios por padrão porque disponibilidade e gratuidade mudam por modelo/conta. Consulte [limites da Groq](https://console.groq.com/docs/rate-limits) e [preços da API Gemini](https://ai.google.dev/gemini-api/docs/pricing). O código não consegue verificar o plano de cobrança de uma chave; `LLM_FREE_TIER_CONFIRMED` só deve ser ativado após essa conferência. Conta gratuita sem faturamento e limites da aplicação são necessários em conjunto.

O modelo `openai/gpt-oss-20b` consta na [cota gratuita da Groq](https://console.groq.com/docs/rate-limits), consultada em 28/11/2026. Esse identificador se refere ao modelo aberto hospedado pela Groq; não chama a API da OpenAI. A aplicação usa esforço de raciocínio baixo nesse modelo.

Proteções: até **12 investigações por dia UTC**, uma em andamento por vez e uma tentativa por provedor. A Groq recebe o dossiê consolidado em uma chamada, porque [saída estruturada não aceita ferramentas na mesma chamada](https://console.groq.com/docs/structured-outputs); o Gemini pode usar até três passos. Na configuração principal/reserva acima são até quatro chamadas por investigação, com 700 tokens de saída por passo (configuráveis; teto de 1.000 tokens). Sem retries automáticos; timeout de 22 segundos por provedor e 50 segundos total. Ocorrências do mesmo tipo e trajeto não consomem outra investigação em dez minutos simulados. Uma tentativa por evento; falha ou cota esgotada mantém a decisão manual.

Ferramentas trabalham sobre um snapshot causal, sem códigos de cartão, e incluem `resumir_evento` e `validacoes_recentes`. O resumo inicial já é fornecido para economizar rodadas. Ferramentas e consumo ficam registrados, sem persistir raciocínio privado do modelo. Respostas são validadas com Zod, inclusive pontos autorizados. A IA não possui ferramenta de publicação. Resultados de rodadas antigas são descartados; eventos resolvidos não podem publicar.

**Groq validada em uma investigação real com `openai/gpt-oss-20b`.** A resposta estruturada passou pela validação, recomendou não publicar e nenhum aviso foi criado. Consumo: 2.503 tokens de entrada e 166 de saída. Evidência em [ia.json](reports/ia.json). Isso valida uma execução, não a qualidade geral do modelo. Gemini permanece sem chave e não foi testado; indisponibilidade mantém a avaliação manual. A consulta à API confirma autenticação e disponibilidade do modelo, não o plano de faturamento da conta.

## Arquitetura

```mermaid
flowchart LR
  GPS[GPS real e GTFS] --> Motor[Motor causal]
  Historico[Histórico 07 e 14/11] --> Motor
  GPS --> Templates[Embarques sintéticos determinísticos]
  Templates --> Motor
  Relogio[Relógio global e cursor] --> Motor
  Motor --> Eventos[Candidatos e evidências]
  Eventos --> IA[Investigação opcional Groq / Gemini]
  Eventos --> Operador[Decisão do operador]
  IA --> Operador
  Operador --> Avisos[Avisos aprovados]
  Motor --> Chegadas[Previsões por ponto]
  Avisos --> Ponto[Ponto Vivo / Passageiro]
  Chegadas --> Ponto
```

- `lib/motor/engine.ts`, `geo.ts`, `contexto.ts`, `previsao.ts`, `detector.ts`, `sintetico.ts`: funções reutilizáveis, sem banco, rede ou IA.
- `lib/motor/repository.ts`: relógio, lock transacional, consulta causal, persistência e reinício. Um `SELECT FOR UPDATE` serializa ticks; chaves por rodada impedem duplicação. Estado compacto em JSONB é adequado às cinco linhas da demo, não à frota inteira.
- `lib/motor/ferramentas.ts`: dossiê e ferramentas de leitura de um snapshot.
- `lib/investigador.ts`: provedores, orçamento, concorrência e validação da resposta.
- `lib/operacao.ts`: decisão e publicação em uma transação. Rejeição nunca publica; aceite sem aviso fecha a ocorrência.
- `lib/db/schema.ts` e `migrations/`: dados, origem sintética, estado da rodada e trilha de decisões.
- `app/`: operação, ponto, passageiro e Route Handlers com respostas `no-store`.

APIs: `GET/POST /api/relogio`, `POST /api/tick`, `GET /api/estado`, `GET /api/mapa`, `GET /api/chegadas/[stopId]`, `GET /api/eventos`, `GET /api/eventos/[id]`, `POST /api/eventos/[id]/investigar`, `POST /api/eventos/[id]/decisao`, `GET/POST /api/cartao-demo`. Escritas de operação exigem `Authorization: Bearer <OPERATOR_TOKEN>`, exceto na apresentação local explicitamente habilitada. O modo local é sempre ignorado em produção. Tick não aceita horário arbitrário e nunca chama IA.

O banco deve ser acessado pelo servidor, nunca pelo cliente Supabase no navegador. As tabelas têm RLS sem políticas públicas; use a conexão administrativa de servidor para migrations e operação. Não envie a chave de operação ou a URL do banco em variáveis `NEXT_PUBLIC_*`.

## Causalidade e método

Em T, um GPS só está disponível se `datetime < T` e `minuto_utc < floorMinute(T)`. Passagens interpoladas esperam os dois registros. Ticks em passos canônicos de 30 segundos tornam os resultados independentes da frequência de polling. GPS atrasado/duplicado, relógio incompatível e coordenadas fora do município são descartados da inferência, preservando os registros brutos.

Passagens seguem [CHEGADAS.md](https://github.com/jucmaluco/builders-day-rio/blob/main/mobilidade/CHEGADAS.md): projeção no traçado, afastamento máximo 60 m, pares até 90 s e 1.500 m, nova volta ao recuar mais de 400 m. A unicidade inclui sequência, preservando pontos repetidos em trajetos circulares. O processamento online não reordena retroativamente posições recebidas fora de ordem.

A previsão soma medianas históricas dos trechos restantes, proporcionais à distância no primeiro trecho. Usa faixa de 15 minutos com pelo menos três amostras, depois estatística agrupada; sem histórico, distância e velocidade recente limitada a 8–40 km/h, com referência de 15 km/h. Só usa GPS recente, até cinco minutos. Nenhum gabarito de 21/11 entra na previsão.

Detector: intervalo sem passagens > máximo de dez minutos e duas vezes a mediana histórica; comboio < dois minutos entre veículos diferentes; desvio persistente >300 m por quatro minutos; GPS ausente e falta de traçado exigem persistência de três minutos e validações sintéticas recentes. Confiança mínima padrão 0,65, heurística. O desvio recebe 0,62 e fica para avaliação manual por não haver confirmação independente.

Sintéticos: semente `rio-pulse-embarques-v1`, hash determinístico por passagem e cartão fictício, intensidade demonstrativa por ponto e horário (pico 1,6×, peso de ponto 1–2, base 0–4 embarques). Esses parâmetros não foram calibrados com bilhetagem real. O cartão fictício de Eduardo aparece em uma passagem da 483 em Botafogo após 10h15. Falhas ocultam o GPS/traçado somente do consumidor; não usam ausência de GPS como fonte de novas validações.

## Resultados medidos

Percentual dentro de dois minutos, calculado com `tools/organizadores/avaliar_previsao.py`, sem alterar o avaliador:

| Linha | Linha de base oficial | Motor |
|---|---:|---:|
| 629 | 45,2% | **77,9%** |
| 557 | 38,3% | **77,2%** |
| 483 | 26,1% | **66,0%** |
| 867 | 46,9% | **89,6%** |
| 863 | 42,6% | **71,3%** |

Os **46%** divulgados pelos organizadores se referem ao caso principal, não à amostra dos cinco exemplos; não é uma comparação direta. A meta de 90% não foi atingida. Na 483, previsões de 10–20 minutos têm acerto de 40,3%, evidenciando a limitação do histórico em situações irregulares.

No Botafogo, sentido Penha (`ca49`): passagens às **10:17:47** e **11:04:42**, intervalo de **46min55s**; candidato detectado às **11h00** com referência histórica de 20,5 min. Comboio com passagens às **11:16:35, 11:18:07 e 11:18:17**, visível ao detector às **11h19**. Nada disso é fixado como gatilho no código.

Replay completo real: **4.912 passagens e 1.561 candidatos**, dos quais **1.456** atingem o limiar heurístico de IA. São sinais por ponto, muitos correlacionados ao longo do trajeto, não 1.456 incidentes independentes. No recorte Botafogo/483/Penha são **dois candidatos elegíveis**. Cenário sintético: 1.541 candidatos, 1.428 acima do limiar, incluindo uma ocorrência sem GPS e uma sem traçado. **Chamadas durante essa avaliação automática: zero.** A seleção é manual, deduplicada e limitada a 12 investigações/dia.

Relatórios: [previsão](reports/avaliacao.json), [replay e evidências](reports/replay.json), [integração](reports/integracao.json), [banco com índices](reports/banco.json). Os CSVs gerados estão em `reports/previsoes/`. O banco local, após carga e exercícios de replay/reset, usa aproximadamente **33,1 MiB**, cerca de **6,9% de 500 MB**; a medição exata atual está no relatório. Meça também o projeto Supabase após carregar: a infraestrutura do serviço pode acrescentar espaço. O tamanho físico varia com atualizações e autovacuum.

```bash
npm test
npm run typecheck
npm run lint
npm run build
npm run avaliar
npm run db:size
npm run test:integracao # só PostgreSQL local; reinicia a rodada da demo
# Com o app iniciado e Chromium instalado pelo Playwright:
npm run test:ui
npm run test:publico # telas públicas e prévia; avisos/consentimento isolados no navegador
```

O tema fornecido por Eduardo está em `app/theme.css`, com Inter, fontes locais, cantos de 1,4 rem e versões clara/escura. O seletor no cabeçalho guarda a preferência entre páginas e recargas. As cores originais foram preservadas; os botões usam uma derivação ligeiramente mais escura para contraste. Referência de componentes: [DESIGN.md](DESIGN.md).

Operação, ponto e passageiro verificados nos dois temas em Chromium headless, 1440×1000 e 390×844, sem erros de JavaScript ou overflow horizontal. Verificados também troca por teclado, persistência do tema e contraste dos pares de texto principais (mínimo 4,63:1). Capturas em `/tmp/rio-pulse-shots`, relatório em [interface.json](reports/interface.json). Não substitui teste em dispositivo físico.

A experiência atual do passageiro e a prévia da Prefeitura também foram verificadas em 320, 390 e 1440 px, com estados sem previsão, erro/reconexão, avisos sincronizados, consentimento e revogação. Os testes de avisos e cartão interceptam respostas somente no navegador, sem alterar o banco. Relatório em [telas-publicas.json](reports/telas-publicas.json); capturas em `.impeccable/review/publico`. O indicador de desenvolvimento do Next fica oculto para não cobrir a navegação inferior da demonstração local.

Foram verificados: disponibilidade causal, pontos circulares, deduplicação A/B/A, determinismo, ticks concorrentes, decisão única, aprovação humana, expiração, encerramento sem aviso, reset em cascata e preservação das entradas. Os CSVs dos casos principal/adicional são opcionais no [README atual do desafio](https://github.com/jucmaluco/builders-day-rio/tree/main/mobilidade); este recorte não os gera.

## Publicar na Vercel

O repositório contém configuração para Next.js na Vercel, Node 22 e instalação reproduzível com `npm ci`. Há um [modelo de GitHub Actions](docs/github-actions-ci.yml) para executar testes, lint, build e verificação de tipos sem credenciais de produção; a ativação está descrita no guia de deploy.

Siga o [guia de deploy](docs/DEPLOY.md) para preparar o PostgreSQL remoto, configurar as variáveis e importar o repositório na Vercel. O build não executa migrations nem carrega dados; essas etapas são feitas uma vez no banco de destino. Banco e senha de Preview devem ser separados de Production, pois a demonstração grava decisões e pode reiniciar a rodada.

Chat de passageiro, rotas multimodais e lembretes do plano original ficam fora deste primeiro recorte operacional.
