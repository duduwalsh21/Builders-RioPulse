# Pitch de 6 minutos: Rio Pulse + Ponto Vivo

Fala entre aspas; o que fazer na tela em itálico. Os números saem de `reports/avaliacao.json`, `reports/replay.json` e `reports/teste-investigador.json`.

## Antes de subir ao palco

- [ ] **Vídeo de 1 minuto** da demo gravado e aberto numa aba (plano B se o deploy ou a rede falharem).
- [ ] No deploy, logado como **Prefeitura — Marina**: **Reiniciar demonstração** com **GPS real**. O relógio fica pausado às 10h15. Clique em **483 · Botafogo**.
- [ ] Abas abertas: operação, `/totem/2020O00082C0` e `/p/2020O00082C0` na aba **Trajeto**.
- [ ] **Investigar com IA** testado uma vez no deploy. Sem chave Groq na Vercel, o dossiê sai só com as evidências e o operador redige o aviso.
- [ ] **Orçamento de IA:** 12 investigações por dia (UTC), e reiniciar a demo não devolve o que foi gasto. Cada ensaio com IA gasta uma. Deixem pelo menos três para a apresentação.
- [ ] Combinado com o time: ninguém mexe no deploy durante o pitch. O relógio é um só.

**Regra de ouro da demo:** quando a ocorrência aparecer às 11h00, clique nela na hora. Abrir pausa o relógio. A 30×, a ocorrência se resolve dez segundos reais depois (11h05), e a publicação fica bloqueada.

## 0:00–0:40 · O problema

Comece pela cena, não pela tecnologia.

> "Sábado, 10h17, ponto em frente ao Botafogo. O 483 acabou de passar. Você espera o próximo. Passam 10, 20, 40 minutos. Às 11h04, finalmente, chega um. Doze minutos depois, chegam mais três, colados. Isso não é hipotético: aconteceu no sábado passado, 21 de novembro, e está nos dados da Prefeitura. A Prefeitura sabia onde cada ônibus estava. Quem estava no ponto, não."

*Durante a fala, a tela da operação fica parada às 10h15, com o filtro 483 · Botafogo.*

Dados: última passagem às 10:17:47 e a seguinte às 11:04:42 (46 min 55 s). Comboio às 11:16:35, 11:18:07 e 11:18:17.

## 0:40–1:20 · A solução

*Ao começar esta parte, clique em **Dar play**. A 30×, a ocorrência aparece por volta de 2:10.*

> "O Rio Pulse é a central de inteligência: percebe o problema, investiga com IA e recomenda o que fazer. O operador da Prefeitura valida. O Ponto Vivo leva isso para a rua: o painel do ponto mostra a previsão e o aviso oficial, e o mesmo aviso chega no celular, sem baixar aplicativo."

## 1:20–4:20 · Demo ao vivo

Fale pouco e deixe a tela mostrar.

**1:20 · Totem, tudo normal.** *Aba do totem (relógio por volta de 10h35).*

> "Este é o painel do ponto em Botafogo. Previsões normais, nenhum aviso."

**1:40 · De volta à operação.** *Volte antes de o relógio passar de 10h55.*

> "O sistema compara cada intervalo com dois sábados anteriores. Aqui o normal é um 483 a cada 20 minutos. O alerta só acende quando o intervalo passa do dobro, para não gerar alarme falso. E ele só usa o GPS que já tinha chegado naquele instante, como seria ao vivo."

**~2:10 · O alerta.** *A ocorrência da 483 aparece às 11h00. Clique nela imediatamente.*

> "Acendeu: 42 minutos sem o 483 em Botafogo."

**2:20 · O dossiê.** *Clique em **Investigar com IA**. Leva alguns segundos. Abra **Ferramentas consultadas**.*

Narre o que estiver na tela, porque a resposta da IA muda a cada execução. No teste gravado, ela fez isto:

> "A IA leu o resumo do evento: último 483 às 10h17, 42 minutos sem passagem, quando o normal é cerca de 20. Viu os próximos ônibus previstos entre 11h01 e 11h15 e recomendou avisar. Ela também marcou o próprio diagnóstico como incerto, porque ausência de sinal no GPS não prova que o ônibus não passou. É isso que eu quero de uma IA na Prefeitura: que diga o que sabe e o que não sabe."

Não diga que ela viu os três ônibus colados: às 11h00 o comboio ainda não aconteceu e não está no dossiê.

**2:55 · O operador.** *Edite o texto do aviso (até 160 caracteres) e clique em **Aprovar e publicar**.*

> "Agora eu sou o operador. A IA propôs; quem decide sou eu."

Texto sugerido: *Linha 483 sentido Penha: intervalo bem maior que o normal. Acompanhe a previsão no painel antes de trocar de linha.*

**3:20 · O aviso na rua.** *Clique em **Ver Ponto Vivo**. Mostre o **Painel do ponto** e depois o **Celular**.*

> "O aviso aprovado já está no ponto. E no celular de quem está esperando."

**3:45 · O assistente.** *Aba do celular → **Trajeto**. Digite "como chego no Maracanã?".*

> "E se a pessoa desistir de esperar? Ela pergunta para onde quer ir."

A resposta gravada sugere a 426 a cada 12 minutos, a 415 e a 409. Evitem Copacabana: no teste, a resposta começou por linhas com intervalo programado de 47 a 75 minutos, porque ordena pelo tempo de viagem.

**4:05 · Se sobrar tempo.** *Feche a ocorrência e dê play.* Às 11h04 o 483 chega; às 11h19 acende o comboio de três ônibus. Leva cerca de 40 segundos reais. Se o tempo estiver curto, só mencione.

## 4:20–5:00 · Por que é confiável

> "A IA nunca publica sozinha: uma pessoa decide, e cada decisão fica registrada. Na 483, a linha deste caso, a previsão acerta 66% das chegadas com erro de até dois minutos. A linha de base oficial, nos mesmos dados, acerta 26%. Nas cinco linhas de exemplo, ficamos entre 66% e 90%."

Não comparem com os 46% divulgados: esse número é do caso principal, não das cinco linhas de exemplo, e um jurado atento percebe.

| Linha | Linha de base oficial | Rio Pulse |
|---|---:|---:|
| 629 | 45,2% | 77,9% |
| 557 | 38,3% | 77,2% |
| 483 | 26,1% | 66,0% |
| 867 | 46,9% | 89,6% |
| 863 | 42,6% | 71,3% |

## 5:00–5:40 · Honestidade e o caminho para o real

> "Hoje rodamos sobre uma manhã real gravada, como o desafio permite. O sistema só usa o dado que já tinha chegado em cada momento, exatamente como seria ao vivo. A API ao vivo da SMTR já existe: o próximo passo é ligá-la no lugar da gravação. Os embarques inspirados no Jaé que mostramos são fictícios, porque não temos integração e dado de cartão é pessoal. Com os dados reais de bilhetagem, isso vira evidência real de demanda. E tudo roda hoje em planos gratuitos."

## 5:40–6:00 · Fecho

> "O Rio Pulse é a inteligência da cidade. O Ponto Vivo é a voz dessa inteligência nas ruas."

## Perguntas prováveis

**Por que o alerta só às 11h00, 43 minutos depois do último ônibus?** A regra exige um intervalo maior que dez minutos e maior que o dobro do típico (20,5 min, então 41 min). É conservadora para não gerar alarme falso, e os limiares são configuráveis.

**E se a IA errar?** O formato do dossiê é validado, a conclusão não. Por isso uma pessoa sempre decide, e a IA declara a própria incerteza. Sem IA ou sem cota, as evidências continuam lá e o operador decide do mesmo jeito.

**Bateram a meta de 90%?** Não. A 867 chegou a 89,6%. A 483 é a mais difícil: em previsões de 10 a 20 minutos à frente, acerta 40%.

**Dá para saber a lotação?** Não, e não prometemos. Embarques sem desembarques, ocupação inicial e capacidade não dão a lotação.

**Quanto custa?** Zero: Vercel Hobby, Supabase Free (cerca de 35 MB de 500 MB) e Groq na cota gratuita, com teto de 12 investigações e 100 mil tokens por dia.

**O replay gera 1.456 alertas elegíveis?** São sinais por ponto, muitos repetidos ao longo do mesmo trajeto, e não 1.456 incidentes. A fila filtra por linha e ponto, e o operador vê um caso por vez.
