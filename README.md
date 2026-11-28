# Rio Pulse + Ponto Vivo

**Da inteligência da Prefeitura à informação no ponto de ônibus.**

**Problema.** A Prefeitura sabe onde cada ônibus está, mas quem espera no ponto não sabe nada. No sábado 21/11/2026, o ponto Botafogo de Futebol e Regatas ficou 47 minutos sem um ônibus da linha 483 no sentido Penha, das 10h17 às 11h04. Doze minutos depois, chegaram três em menos de dois minutos.

**Solução.** O Rio Pulse detecta o problema, um agente de IA investiga e propõe o aviso, um operador da Prefeitura aprova, e o aviso aparece no ponto e no celular. A IA nunca publica sozinha.

**Resultado medido.** Na linha 483, a previsão acerta 66% das chegadas com erro de até 2 minutos. A linha de base oficial, nos mesmos pedidos, acerta 26%. Nas cinco linhas de exemplo, são 66% a 90% contra 26% a 47% ([detalhes](#resultados-medidos)).

### Teste em 2 minutos

**[link do deploy — PREENCHER]** · [vídeo de 1 minuto — PREENCHER]

1. Entre como **Prefeitura — Marina** (`prefeitura@demo.local` / `demo123`).
2. Clique em **Reiniciar demonstração** (↻), mantenha **GPS real** e confirme. Depois clique em **483 · Botafogo** para filtrar o caso.
3. Clique em **Dar play** (30×: uma hora em dois minutos). Em cerca de 1min30, às 11h00 simuladas, o buraco da 483 entra na **Fila de ocorrências**. Abra-o assim que aparecer: o relógio pausa. Sem pausa, a ocorrência se resolve às 11h05, dez segundos reais depois, e a publicação fica bloqueada.
4. Clique em **Investigar com IA**, ajuste o texto e clique em **Aprovar e publicar**.
5. Clique em **Ver Ponto Vivo**: o aviso aparece no painel do ponto e no celular.

O relógio da demonstração é um só para todos: se duas pessoas reiniciarem ao mesmo tempo, uma interfere na rodada da outra.

---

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
npm run preprocess:cidade
npm run dev
```

Origem: **SMTR, Prefeitura do Rio de Janeiro**. Os arquivos vêm do [repositório oficial da trilha](https://github.com/jucmaluco/builders-day-rio/tree/main/mobilidade). Clone-o em uma pasta irmã ou passe o caminho da pasta `mobilidade` para `dados:preparar`. O script copia GTFS, cinco exemplos e chegadas históricas de 07 e 14/11. Não carrega o GPS histórico bruto no banco.

Abra [o login de demonstração](http://localhost:3000/login). Com `DEMO_LOGIN=true` e `OPERATOR_TOKEN` configurado no servidor, escolha um perfil (o formulário já preenche a conta):

| Perfil | E-mail fictício | Senha | Destino |
| --- | --- | --- | --- |
| Passageiro — Eduardo | `eduardo@demo.local` | `demo123` | Celular em Botafogo |
| Prefeitura — Marina | `prefeitura@demo.local` | `demo123` | Painel de operação |

**Trocar perfil** encerra a sessão e volta ao login. As sessões duram oito horas reais e usam cookie assinado; o passageiro não pode alterar o relógio, investigar, ativar cenários ou publicar. São contas públicas de apresentação, não autenticação de pessoas reais. O Ponto Vivo permanece público, acessível pelo botão no login e por **Ver Ponto Vivo** na operação. A configuração já está habilitada no ambiente local.

Com `DEMO_LOGIN=false`, permanece o acesso anterior: `DEMO_LOCAL=true` libera controles apenas em desenvolvimento com app e banco locais; em outros ambientes, use `OPERATOR_TOKEN` em **Opções**.

A faixa acima da aplicação concentra play, pausa, horário, progresso e reinício. **Dar play** sempre inicia a 30×: uma hora de operação em dois minutos. O painel abaixo tem navegação lateral, indicadores calculados, fluxo de embarques explicitamente simulados, mapa interativo e fila de ocorrências. Abrir uma ocorrência pausa a reprodução para a revisão humana.

O mapa usa Leaflet e [OpenStreetMap](https://www.openstreetmap.org/copyright), sem chave de mapa. O fundo cartográfico precisa de internet; posições e trajetos vêm do banco local. Mostramos somente posições já disponíveis na simulação, registradas nos últimos cinco minutos. Filtrar uma linha desenha seu trajeto; os marcadores mostram veículo, destino e horário da posição.

- Login fictício: `/login`.
- Operação: `/` (perfil Prefeitura com o login ativo).
- Ponto Vivo: `/totem/2020O00082C0`.
- Passageiro, trajetos e cartão fictício de Eduardo: `/p/2020O00082C0`.
- Bancada dos agentes: `/teste-agentes`.

No menu **Ponto Vivo** da operação, escolha um ponto e alterne entre **Painel do ponto** e **Celular**. A prévia incorpora as rotas públicas reais, com o mesmo relógio e os mesmos avisos aprovados. É possível copiar o link ou abrir a tela em outra aba. Ao redigir um aviso, o dossiê mostra uma prévia identificada como ainda não publicada.

A tela do passageiro tem navegação **Meu ponto**, **Estações/pontos**, **Lembretes**, **Trajeto** e **Meu cartão**, com próxima chegada em destaque e vínculo fictício revogável. Avisos oficiais ficam no acesso **Avisos do seu ponto**, em Meu ponto. O diretório permite buscar e trocar o ponto de embarque. Lembretes diários guardam ponto, linhas e horário no banco, com avisos de 30 e 15 minutos antes da chegada estimada, pausa, retomada e remoção. Funcionam com o app aberto, com notificações opcionais do navegador; nesta demonstração, seguem o relógio do replay. Veja [comportamento e validação dos lembretes](docs/LEMBRETES.md).

O Ponto Vivo lista todas as chegadas estimadas dos próximos 20 minutos. Usa GPS do replay quando disponível e completa as outras linhas com frequências GTFS identificadas como aproximadas e sem GPS. Incidentes simulados mostram o atraso e ajustam as previsões. Os controles do replay ficam na operação; celular e painel mostram a identificação da demonstração e o horário simulado. O vínculo continua limitado ao acesso de demonstração já existente; não há autenticação real de passageiro.

O seed cria Eduardo e o cartão fictício, inicialmente sem consentimento. O vínculo é ativado explicitamente pela interface e pode ser revogado; este perfil é compartilhado na demonstração, não um sistema real de autenticação de passageiros.

## Incidentes mockados

Na Prefeitura, abra **Cenários da demo**. Os três roteiros afetam a linha 483, sentido Penha, em Botafogo de Futebol e Regatas:

| Cenário fictício | Acréscimo na previsão | Duração no relógio simulado |
| --- | --- | --- |
| Acidente no entorno | 12 minutos | 20 minutos |
| Trânsito lento | 7 minutos | 15 minutos |
| Ônibus com pane | 18 minutos, somente no veículo previsto mais próximo | 25 minutos |

A duração termina antes se o replay chegar às 11h31. O efeito vale enquanto o cenário está ativo, somente para previsões disponíveis; não inventa um veículo quando não há previsão. Se vários cenários atingirem a mesma chegada, vale o maior atraso. Cada cenário pode ser ativado uma vez por rodada: repetir a requisição não duplica dados. **Encerrar cenário** retira o impacto e encerra seu aviso. **Reiniciar demo** permite repetir os três roteiros.

Os eventos persistem com `origem=sintetica`, `mock=true`, rodada e horários. Esta camada não altera GPS, passagens, histórico nem avaliação oficial. Celular, Ponto Vivo, ferramentas dos agentes e lembretes usam a mesma previsão ajustada, identificada como simulada. O atraso é ilustrativo, não um modelo de tráfego ou confirmação de acidente real.

Ativar abre a revisão e **não publica**. Use **Preparar aviso simulado**, revise o rascunho e então **Aprovar e publicar**. O texto deve começar com `Simulação:`; a API preserva essa identificação. Avisos duram até dez minutos simulados, limitados ao encerramento do cenário. Os cenários e o login não gastam chamadas de IA.

Validação: `npm test`, `npm run test:login` e `npm run test:cenarios`. O último usa somente a base local, exige o replay pausado com previsões disponíveis e uma rodada sem cenários manuais; cria e remove suas fixtures. O teste de login deixa um acidente fictício ativo, sem publicar o aviso.

## Roteiro da demonstração

1. Comece com GPS real e clique em **483 · Botafogo**. O relógio inicia pausado às **10h15 de 21/11/2026**, horário do Rio; 10h–10h15 aquecem o estado.
2. Clique em **Dar play** na faixa superior. A velocidade é 30×. Por volta das **11h00** aparece o intervalo sem passagens da 483, sentido Penha. Abra a ocorrência para pausar e examinar o dossiê.
3. A IA, quando configurada, propõe diagnóstico e texto. Sem IA, leia a mesma evidência, redija o aviso e aprove. Também é possível encerrar sem aviso ou rejeitar.
4. Confira o aviso no Ponto Vivo. Ele vale por dez minutos **simulados**.
5. Retome até **11h19**, pause e confira o comboio de três veículos. A opção “Incluir resolvidas e decididas” mantém o histórico acessível.
6. Reinicie no cenário **GPS com falhas sintéticas**. Entre 10h30 e 10h50, um veículo perde o GPS visível e outro perde o traçado. As validações sintéticas continuam a partir do fluxo de referência.

Reiniciar apaga passagens, candidatos, investigações, decisões, avisos, conversas e lembretes avulsos da rodada. Preserva GPS, GTFS, históricos, templates sintéticos, perfil/consentimento, cadastros de lembretes diários e orçamento diário da IA. As notificações diárias exibidas ficam restritas à rodada atual. O replay termina às 11h31, permitindo consumir o último lote de GPS. Sem visitantes não há cron: a próxima consulta processa o tempo transcorrido.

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

O modelo `openai/gpt-oss-120b`, usado na validação final, consta na [cota gratuita da Groq](https://console.groq.com/docs/rate-limits), consultada em 28/11/2026. Esse identificador se refere ao modelo aberto hospedado pela Groq; não chama a API da OpenAI. A aplicação usa esforço de raciocínio baixo nesse modelo.

Proteções compartilhadas: **60 tentativas de IA e 100.000 tokens por dia UTC**, com reserva conservadora antes da rede; configuração permite reduzir esses limites. Saída configurada em 1.200 tokens (teto 1.600), sem retries automáticos, timeout de 11 segundos por provedor. Há até duas tentativas por decisão (principal e reserva). Sem chave, cota ou resposta válida, a evidência continua disponível. As cotas por minuto do provedor também se aplicam.

O investigador usa uma fila com lease, cursor persistido e uma investigação por evento. `POST /api/investigacoes/proximo` retoma primeiro a investigação ativa; só então seleciona outro evento novo elegível. Cada POST faz uma decisão de IA e, se necessário, sua consulta ao motor. `GET` permite consultar o último andamento sem custo de IA. Até **12 investigações/dia**, **5 ferramentas/evento**, **5 decisões de IA/evento**, **6 tentativas externas/evento** contando reserva e falhas. O resumo inicial é executado em código e persistido antes da primeira chamada. Cada consulta posterior é salva imediatamente. Queda do processo permite retomada após expirar o lease; uma reserva de cursor feita antes da queda continua contando no limite. Falha/cota encerra como `incompleta` e encaminha para `aguardando_operador`; eventos já resolvidos mantêm seu estado encerrado.

As oito ferramentas são `resumir_evento`, `posicoes_linha`, `qualidade_gps`, `intervalo_tipico`, `prever_chegadas`, `pontos_a_frente`, `outras_linhas` e `embarques_viagem`. O modelo escolhe as consultas usando uma decisão JSON validada, e o servidor executa a função; isso evita misturar chamadas nativas de ferramenta com a saída estruturada da Groq. As saídas ficam congeladas no corte causal da investigação. Embarques têm origem sintética explícita, sem códigos de cartão; a viagem é inferida por veículo/shape/volta e pode estar parcialmente observada. Não são lotação nem comprovação independente do GPS.

O dossiê final passa por Zod e validação dos pontos/alternativa: real, gravidade, confiança, resumo, evidências, recomendação, texto de até 160 caracteres, pontos, alternativa e reavaliação. Horários chegam ao modelo já convertidos para o Rio; a auditoria conserva UTC. O agente **não publica**. Seus textos e interpretações ainda exigem revisão humana — validação de formato não comprova a conclusão. A investigação de Botafogo está em [teste-investigador.json](reports/teste-investigador.json). Gemini permanece sem chave neste ambiente e não foi testado. A consulta à API confirma disponibilidade do modelo, não o faturamento da conta.

## Assistente e rede da cidade

`npm run preprocess:cidade` lê o GTFS localmente e grava 7.694 paradas, 935 padrões de linha/sentido e calendários/frequências. Seleciona o shape mais frequente por `route_id/direction_id`, desempata pelo ID e usa a viagem de menor ID desse shape. Dos 1.031.419 registros de stop_times, grava **zero registros brutos**; conserva 53.124 ocorrências de parada nas sequências compactas. Variantes de itinerário fora do padrão representativo não estão cobertas. Relatório: [gtfs-cidade.json](reports/gtfs-cidade.json).

`POST /api/assistente` interpreta o destino, consulta funções determinísticas e escreve uma orientação curta. São normalmente **duas chamadas de IA por pergunta** (interpretação e texto), uma para esclarecimento/proposta de lembrete, zero para selecionar outra parada já oferecida. Até quatro tentativas externas por pergunta com reserva. Todos os cartões são produzidos pelo código. As duas perguntas de validação e seus cartões estão em [teste-assistente.json](reports/teste-assistente.json).

O cálculo enumera todas as combinações diretas e com uma baldeação, dentro de 400 m de caminhada inicial, 300 m na troca e 600 m no destino. Para a mesma combinação de linhas/sentidos conserva o percurso de menor tempo programado mais caminhada; não elimina combinações por uma quantidade máxima. A tela revela mais opções progressivamente. Caminhadas usam distância geodésica e 75 m/min: não verificam calçadas, travessias ou barreiras. Frequências respeitam calendário, exceções, offsets por parada e horários acima de 24h. Serviço programado não confirma operação real nem garante uma conexão. Apenas 629, 557, 483, 867 e 863 usam previsão GPS do replay; as outras exibem intervalos programados. Avisos vêm exclusivamente de publicações humanas ativas na rodada.

A busca tenta nomes das paradas primeiro. Nomes ambíguos mostram a parada de referência e permitem escolher outra. Só quando não há correspondência consulta Nominatim, por envio explícito da pessoa, com User-Agent identificado, cache de 30 dias e trava global de no máximo uma requisição por segundo. A busca se limita ao Rio. O endpoint pode ser trocado por `NOMINATIM_URL`, e a identificação por `NOMINATIM_USER_AGENT`. Atribuição OpenStreetMap aparece na tela. Não usar autocomplete nem geocodificação em lote; seguir a [política do serviço](https://operations.osmfoundation.org/policies/nominatim/).

A conversa é gravada em `mensagem`, por usuário demonstrativo, ponto e rodada. O histórico de contexto é limitado às seis mensagens recentes; os metadados salvos não duplicam os milhares de cartões. O agente somente insere **proposta** de lembrete. O botão Confirmar chama `POST /api/lembretes`, validando usuário, rodada, expiração e idempotência sob trava. Linhas sem previsão GPS não prometem lembrete de chegada. O aviso aparece na tela aberta, consultado por `GET /api/lembretes`; não há push, SMS ou integração real de passageiro. O perfil Eduardo é compartilhado por todos que abrem esta demonstração.

```bash
npm run test:investigador # reinicia apenas o banco local; 10h35 sem evento, investiga após 11h00
npm run test:assistente   # imprime respostas/cartões para Copacabana e Maracanã
node --import tsx scripts/testar-fila.ts # retomada/concorrência com provedor simulado
node --import tsx scripts/testar-servicos-agentes.ts # cache e confirmação de lembrete
npm test
npm run typecheck
npm run lint
```

O buraco não existe às 10h35 segundo a regra atual. O script registra isso sem chamada de IA e avança até o disparo real às **11h00**; não cria evento artificial. Os testes de interface usam respostas reais já gravadas e fixtures explícitas de lembrete/falha, sem novas chamadas de IA. Em [agentes-ui.json](reports/agentes-ui.json), constam as verificações em 320, 390 e 1440 px.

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

Replay completo real: **4.912 passagens e 1.561 candidatos**, dos quais **1.456** atingem o limiar heurístico de IA. São sinais por ponto, muitos correlacionados ao longo do trajeto, não 1.456 incidentes independentes. No recorte Botafogo/483/Penha são **dois candidatos elegíveis**. Cenário sintético: 1.541 candidatos, 1.428 acima do limiar, incluindo uma ocorrência sem GPS e uma sem traçado. **Chamadas durante essa avaliação automática: zero.** A seleção ocorre pela fila ou por evento, é deduplicada e limitada a 12 investigações/dia.

Relatórios: [previsão](reports/avaliacao.json), [replay e evidências](reports/replay.json), [integração](reports/integracao.json), [banco com índices](reports/banco.json). Os CSVs gerados estão em `reports/previsoes/`. O banco local, após carga e exercícios de replay/reset, usa aproximadamente **34,53 MiB**, cerca de **7,24% de 500 MB**; a medição exata atual está no relatório. Meça também o projeto Supabase após carregar: a infraestrutura do serviço pode acrescentar espaço. O tamanho físico varia com atualizações e autovacuum.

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
