# Plano de construção — Rio Pulse + Ponto Vivo

Nov 28, 2026 · @Eduardo Walsh Stefan

## Resumo e decisões

Até 17h30 entregamos um monitor que acha problemas reais nas 5 linhas de exemplo, investiga cada um com um agente de IA, deixa o operador decidir e publica o aviso no totem do ponto e no celular do passageiro.

| Decisão | Escolha |
| --- | --- |
| Trilha | Prefeitura do Rio, Monitor Inteligente da Mobilidade (Níveis 1, 2 e 3) |
| Stack | Next.js full-stack em TypeScript |
| Banco | Postgres na nuvem (Supabase ou Neon) |
| Dados do replay | 5 linhas dos exemplos (629, 557, 483, 867, 863), sábado 21/11, 10h às 11h30 |
| Relógio | Global, compartilhado por todos, controlado pelo operador |
| Agentes | Investigador (operação) e assistente do passageiro (celular) |
| Autonomia | O operador decide sempre; o agente nunca publica sozinho |
| Totem do ponto | Próximas chegadas e aviso oficial |
| Celular via QR | Tudo do totem, mais lembrete, rotas (baldeação sinalizada) e chat |
| Cadastro | Usuário de demonstração pronto |
| Lembrete | Notificação no navegador |
| Modelo de IA | Em aberto; uma camada troca o provedor por variável de ambiente |
| Time | 3 pessoas |

Caso da demo: linha 483, ponto Botafogo de Futebol e Regatas, sentido Penha. Nenhum ônibus passa entre 10h17 e 11h04 (46,9 min), e às 11h16–11h18 chegam três colados.

## Arquitetura técnica

Um único app Next.js na Vercel, com Postgres na nuvem: o código pesado (passagens, previsão, detector) roda nas rotas de API, e a IA só recebe o que já foi calculado.

- **Pré-processamento (roda uma vez, antes da demo).** Lê o GTFS das 5 linhas (traçados, pontos, ordem e distância de cada ponto no traçado) e o GPS dos 5 exemplos, e grava no Postgres. Do histórico, calcula o tempo típico de cada trecho e o intervalo típico de cada ponto por faixa de 15 minutos.
- **Motor (rotas de API).** Relógio, passagens dos ônibus pelos pontos, previsão de chegada e detector de eventos. Na Vercel nada roda em loop: a tela do operador chama `/api/tick` a cada poucos segundos, e o motor processa o que falta até a hora simulada, sem duplicar (chave única por evento).
- **Agentes (rotas de API).** Chamam o modelo pela Vercel AI SDK, que troca Anthropic, OpenAI ou Google por variável de ambiente. As ferramentas dos agentes são as mesmas funções do motor.
- **Telas.** Rio Pulse em `/operacao`, totem em `/totem/[stopId]` e celular em `/p/[stopId]`.

Três regras que os jurados vão conferir no código:

1. **Só vale o que já tinha chegado.** Um registro de GPS só entra se o `datetime` dele for anterior à hora simulada e o `minuto_utc` for de um minuto anterior a ela.
2. **O histórico exclui o dia da demo.** O replay é de 21/11, então tempos e intervalos típicos vêm só de 07/11 e 14/11. As chegadas observadas dos exemplos servem para medir a previsão, nunca como entrada.
3. **Nada fixo no código.** Tudo que aparece no totem sai do motor naquele instante.

O relógio global é uma linha no banco: hora simulada = início simulado + (agora − início real) × velocidade. Só a tela do operador mexe nele (iniciar, pausar, 1×, 5×, 10×) e tem o botão **Reiniciar demo**, que volta para 10h15 e limpa eventos, decisões e avisos da rodada.

## Entidades e relacionamentos

São 17 tabelas em três grupos: o que vem dos dados da Prefeitura, o que o motor calcula e o que a operação e o passageiro geram.

| Entidade | Campos principais | Relacionamentos |
| --- | --- | --- |
| **Dados da Prefeitura** |  |  |
| Linha | servico, nome | 1→N Trajeto |
| Trajeto | shape\_id, servico, destino, comprimento\_m, geometria | N→1 Linha; 1→N PontoTrajeto |
| Ponto | stop\_id, nome, lat, lon | 1→N PontoTrajeto; N↔N Aviso; 1→N Lembrete |
| PontoTrajeto | shape\_id, stop\_id, sequencia, distancia\_m | liga Trajeto e Ponto |
| Veiculo | id\_veiculo | 1→N RegistroGPS; 1→N Passagem |
| RegistroGPS | id\_veiculo, servico, shape\_id, lat, lon, velocidade, datetime, minuto\_utc | N→1 Veiculo; N→1 Trajeto |
| **Calculado pelo motor** |  |  |
| Passagem | id\_veiculo, stop\_id, shape\_id, instante | N→1 Veiculo; N→1 Ponto |
| TempoTrecho | shape\_id, de\_stop, para\_stop, faixa\_15min, mediana\_s, amostras | do histórico de 07 e 14/11 |
| IntervaloTipico | stop\_id, shape\_id, faixa\_15min, mediana\_s | do histórico; usado pelo detector |
| **Operação** |  |  |
| Evento | tipo, servico, shape\_id, stop\_id, id\_veiculo, detectado\_em, evidencia (json), confianca\_regra, regra, status | 1→1 Investigacao; 1→0..1 Decisao |
| Investigacao | evento\_id, modelo, passos (json), diagnostico, confianca, recomendacao, texto\_sugerido, pontos\_sugeridos, alternativa | N→1 Evento |
| Decisao | evento\_id, acao, texto\_final, operador, decidido\_em (simulado e real) | 1→0..1 Aviso |
| Aviso | evento\_id, texto, servico, valido\_de, valido\_ate, status | N↔N Ponto via AvisoPonto |
| AvisoPonto | aviso\_id, stop\_id | liga Aviso e Ponto |
| **Passageiro** |  |  |
| Usuario | nome (demonstração) | 1→N Lembrete; 1→N Mensagem |
| Lembrete | usuario\_id, stop\_id, servico, antecedencia\_min, status, disparado\_em | N→1 Usuario; N→1 Ponto |
| Mensagem | usuario\_id, papel, conteudo, ferramentas (json) | N→1 Usuario |

O relógio é uma tabela de uma linha só (início real, início simulado, velocidade, pausado) e fica fora da contagem.

O evento passa por estes estados: **novo** → **em investigação** → **aguardando operador** → **publicado** ou **rejeitado**. Se o problema se resolve antes da decisão (o ônibus chegou), vira **expirado**. O aviso publicado fica **ativo** até o operador encerrar ou o `valido_ate` passar.

`eventos.csv`, `decisoes.csv` e as previsões saem dessas tabelas nos formatos dos modelos do repositório.

## Agentes

São dois agentes com papéis separados: o investigador trabalha para o operador e nunca publica; o assistente trabalha para o passageiro e só cria lembrete com confirmação. O detector de eventos é código, não agente.

### Investigador (Rio Pulse)

Recebe cada evento novo do detector (buraco, comboio, desvio), decide o que consultar e entrega um dossiê para o operador. A ordem das consultas não é fixa: se a posição de um ônibus parecer estranha, ele checa a qualidade do dado antes de concluir.

| Ferramenta | O que devolve |
| --- | --- |
| `passagens_recentes(stop_id, shape_id, janela_min)` | Ônibus que passaram no ponto e os intervalos entre eles |
| `posicoes_linha(servico, shape_id)` | Onde está cada ônibus no traçado e há quanto tempo enviou o último registro |
| `qualidade_veiculo(id_veiculo)` | Registros atrasados, relógio errado, trechos fora do traçado |
| `intervalo_tipico(stop_id, shape_id, faixa)` | Mediana histórica do intervalo naquele horário |
| `prever_chegadas(stop_id, servico)` | Próximas chegadas previstas pelo motor |
| `pontos_afetados(shape_id, a_partir_de)` | Pontos à frente no mesmo sentido |
| `linhas_no_ponto(stop_id)` | Outras linhas que servem de alternativa |

Saída em JSON validado: real (sim, não, incerto), gravidade, confiança de 0 a 1, resumo, evidências, recomendação (avisar ou não avisar), texto do aviso (até 160 caracteres), pontos, alternativa e quando reavaliar.

Regras: no máximo 8 chamadas de ferramenta por evento; ferramenta que falha é registrada e baixa a confiança; cada passo (ferramenta, entrada, resumo da saída) fica gravado em `Investigacao.passos` e aparece para o operador.

### Assistente do passageiro (Ponto Vivo, celular)

Recebe uma frase livre ("quero ir pra Copacabana") e o ponto onde a pessoa está, que vem do QR. Responde com uma rota e o próximo ônibus.

| Ferramenta | O que devolve |
| --- | --- |
| `buscar_destino(texto)` | Pontos e bairros do GTFS que batem com o texto |
| `rotas(origem, destino)` | Todas as opções diretas e com uma baldeação, marcando onde trocar |
| `prever_chegadas(stop_id, servico)` | Próximas chegadas da linha sugerida |
| `avisos_ativos(servicos)` | Avisos publicados que afetam as linhas da rota |
| `criar_lembrete(stop_id, servico, antecedencia_min)` | Lembrete salvo; só roda depois que a pessoa confirma |

Previsão ao vivo existe só para as 5 linhas do replay. Para as outras, o assistente mostra o intervalo programado do GTFS e diz isso com clareza.

### Fica para depois

Um agente revisor, em outro modelo, conferindo o dossiê antes do operador. É o próximo passo natural para subir a nota de Fluxo Agêntico.

## Fluxos

O fluxo da operação tem uma trava humana no meio: o agente investiga e propõe, mas só o operador publica.

&#91;embedded content: fluxo da operação · do GPS ao totem, com a decisão humana\]

Se o problema se resolve antes da decisão (o ônibus chegou), o evento vira expirado e sai da fila sem aviso.

### Totem do ponto

1. A página fica aberta numa tela no ponto e se atualiza a cada 5 a 10 segundos.
2. Mostra as próximas chegadas calculadas pelo motor e o aviso ativo daquele ponto, se houver.

### Celular via QR

1. O passageiro lê o QR do totem e abre `/p/[stopId]`, já como usuário de demonstração.
2. Vê o mesmo conteúdo do totem.
3. **Lembrete:** escolhe a linha e a antecedência, o navegador pede permissão, e a página dispara a notificação quando a previsão chega à antecedência escolhida. Funciona com a aba aberta, o que basta para a demo.
4. **Chat:** a pessoa diz para onde vai. O assistente acha o destino, monta as rotas (diretas e com baldeação sinalizada), confere previsões e avisos e responde com cartões de rota. Se ela pedir, cria o lembrete depois de confirmar.

## Telas

São 8 telas: 4 do Rio Pulse para o operador e 4 do Ponto Vivo para o cidadão. As 5 marcadas como essenciais bastam para o jurado testar o fluxo principal.

| Tela | Rota | Quem usa | O que tem | Prioridade |
| --- | --- | --- | --- | --- |
| Visão geral | `/operacao` | Operador | Relógio simulado e controles, mapa das 5 linhas, indicadores, botão Reiniciar demo | Essencial |
| Fila de alertas | `/operacao/eventos` | Operador | Eventos por status, tipo, linha, ponto e confiança; novos piscam | Essencial |
| Dossiê do evento | `/operacao/eventos/[id]` | Operador | Evidência do detector, passos do agente, diagnóstico, texto editável, pontos, aceitar / ajustar / rejeitar | Essencial |
| Registro e exportação | `/operacao/decisoes` | Operador e jurado | Histórico de decisões; baixar `eventos.csv` e `decisoes.csv` | Desejável |
| Totem do ponto | `/totem/[stopId]` | Quem está no ponto | Nome do ponto, relógio, próximas chegadas, aviso oficial, QR para o celular | Essencial |
| Ponto no celular | `/p/[stopId]` | Passageiro | Tudo do totem, com atalhos para lembrete, rotas e chat | Essencial |
| Rotas e chat | `/p/[stopId]/rotas` | Passageiro | Campo "para onde você vai?", conversa com o assistente, cartões de rota com baldeação sinalizada | Desejável |
| Lembretes | `/p/[stopId]/lembretes` | Passageiro | Criar e cancelar lembretes; pedido de permissão de notificação | Desejável |

O totem e o celular atualizam sozinhos a cada 5 a 10 segundos. Toda tela mostra o horário simulado no topo, como o repositório pede.

## Prioridades, time e cronograma

O fluxo principal (detectar, investigar, decidir, publicar no totem) fica pronto e no ar até 15h30; o resto do celular entra só depois disso.

**Essencial.** Replay com relógio global, passagens e previsão, detector de buraco e comboio, investigador, dossiê com decisão, totem e celular básico, deploy e README.

**Desejável.** Assistente do passageiro com rotas e baldeação, lembrete no navegador, exportação dos CSVs, detector de desvio.

**Se sobrar tempo.** Agente revisor em outro modelo, mapa ao vivo dos ônibus, feed GTFS-realtime de avisos.

| Pessoa | Frente | Entrega |
| --- | --- | --- |
| P1 | Dados e motor | Pré-processamento, schema e carga no Postgres, relógio, passagens, previsão medida com `avaliar_previsao.py`, detector, `/api/tick` e as funções que os agentes usam como ferramentas |
| P2 | Agentes | Camada de modelo, investigador (prompt, ferramentas, saída validada, passos gravados), assistente do passageiro (rotas, baldeação, lembrete) |
| P3 | Produto | As 8 telas, notificação do navegador, deploy na Vercel, README, roteiro da demo e pitch |

Nos primeiros 45 minutos os três fecham juntos o contrato: o schema do banco, os tipos TypeScript compartilhados e a assinatura de cada função do motor. A partir daí P2 e P3 trabalham com dados de mentira enquanto P1 entrega os reais.

| Horário | P1 · Dados e motor | P2 · Agentes | P3 · Produto |
| --- | --- | --- | --- |
| 10h–10h45 | Contrato, repositório, Supabase | Contrato, escolha do modelo e chave | Contrato, projeto na Vercel |
| 10h45–12h | Pré-processamento e passagens | Investigador com ferramentas de mentira | Telas com dados de mentira |
| 13h–14h30 | Previsão, detector, `/api/tick` | Assistente do passageiro | Dossiê e totem ligados à API real |
| 14h30–15h30 | Integração ponta a ponta no caso da 483 | Integração | Integração e deploy |
| 15h30–16h30 | Medir previsão, ajustar detector | Ajustar prompts com eventos reais | Lembrete, rotas, exportação |
| 16h30–17h15 | Corrigir o que o teste externo achar | Idem | README e teste por alguém de fora |
| 17h15 | Envio pelo formulário |  |  |

Depois das 17h30, ensaio do pitch de 6 minutos até as 18h30.

## Riscos, demo e entrega

O maior risco é o relógio global: dois jurados testando ao mesmo tempo mexem no mesmo replay.

| Risco | O que fazer |
| --- | --- |
| Jurados ao mesmo tempo no relógio global | Botão Reiniciar demo; o README avisa que o replay é compartilhado e manda reiniciar antes de testar |
| Investigação passa do tempo-limite da Vercel | Rodar o agente em rota própria com tempo máximo maior, gravar o andamento e a tela consultar até concluir |
| Modelo de IA indefinido | Decidir até 10h45; a camada única permite trocar depois sem mexer no resto |
| Previsão abaixo de 46% (a regra de bolso) | Começar pelo tempo típico de trecho do histórico e medir nos 5 exemplos antes de ligar no totem |
| Escopo do celular grande demais | Lembrete, rotas e chat só entram depois do fluxo principal no ar |
| Desclassificação por regra | Primeiro commit depois das 10h, repositório público, deploy fora do localhost, nada fixo no código |

### Roteiro da demo (6 minutos)

1. A dor em uma frase: no ponto, ninguém sabe quando o ônibus chega.
2. Reiniciar o replay às 10h15 e abrir o totem do ponto Botafogo de Futebol e Regatas, sentido Penha: operação normal.
3. Acelerar o relógio. Por volta de 10h32 o Rio Pulse acende um possível buraco na 483.
4. Abrir o dossiê e mostrar os passos do agente: onde estão os ônibus, intervalo típico, previsão, pontos afetados, texto sugerido.
5. O jurado, como operador, ajusta o texto e publica. O totem e o celular mudam na hora.
6. No celular, perguntar ao assistente como chegar a Copacabana e criar um lembrete.
7. Às 11h16 aparece o comboio de três ônibus, confirmando o diagnóstico.
8. Fechar com o que está pronto hoje, o próximo passo (revisor e rede inteira) e a frase do pitch.

### Checklist de entrega

- [ ] Repositório público com o primeiro commit depois das 10h
- [ ] Deploy no ar, testado num computador de fora do time
- [ ] README com nome do time, integrantes, trilha e problema
- [ ] README com arquitetura, onde entra o humano e como a IA foi usada
- [ ] README com o que veio pronto: bibliotecas, dados da SMTR, lógica aproveitada dos scripts do repositório
- [ ] README com o roteiro de teste do jurado: reiniciar, ponto, horário, onde olhar o resultado
- [ ] `eventos.csv` e `decisoes.csv` exportados, com o modelo usado em cada linha
- [ ] Previsões medidas nos 5 exemplos, com o número no README
- [ ] Envio pelo formulário até 17h15
