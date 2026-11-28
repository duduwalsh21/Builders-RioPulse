---
name: Rio Pulse
description: Operação de mobilidade, evidências e avisos aprovados
colors:
  primary: "oklch(0.5828 0.2188 258.8797)"
  primary-foreground: "oklch(0.967 0.0029 264.5419)"
  background: "oklch(0.9946 0.0026 286.3519)"
  foreground: "oklch(0.1615 0.0105 285.1663)"
  card: "oklch(1 0 0)"
  muted: "oklch(0.9601 0.0093 286.2229)"
  muted-foreground: "oklch(0.5052 0.0379 284.964)"
  secondary: "oklch(0.9518 0.0231 277.9569)"
  secondary-foreground: "oklch(0.4446 0.0983 268.5283)"
  border: "oklch(0.9163 0.0162 286.0759)"
  ring: "oklch(0.5565 0.243 261.9529)"
  button-primary: "color-mix(in oklch, oklch(0.5828 0.2188 258.8797) 94%, black)"
typography:
  headline:
    fontFamily: "Inter, sans-serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Inter, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontSize: "13px"
    fontWeight: 600
rounded:
  control: "calc(1.4rem - 2px)"
  panel: "1.4rem"
  badge: "calc(1.4rem - 4px)"
spacing:
  small: "8px"
  group: "16px"
  section: "24px"
  page: "32px"
components:
  button-primary:
    backgroundColor: "{colors.button-primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.control}"
    padding: "8px 14px"
  panel:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.panel}"
    padding: "24px"
---

# Rio Pulse — sistema de interface

## Overview

**Creative North Star: "Horários e passagens legíveis"**

Interface operacional para uma apresentação em ambiente iluminado. A pessoa encontra o relógio, escolhe uma ocorrência, examina a evidência e decide. Sinalização de pontos e tabelas de horário orientam paleta, densidade e sequência visual de veículo/horário, mantendo controles web convencionais.

A primeira tela operacional foi confirmada pelo usuário. A paleta, fontes, raios e sombras foram substituídos pelo CSS fornecido por Eduardo em 28/11/2026. O layout operacional foi preservado. Referência anterior de composição: seed:e4c1e5e34f0d02a4; a identidade vigente é a do tema enviado. A documentação acompanha `app/theme.css`, `app/globals.css`, `operacao.tsx` e `ponto-vivo.tsx`.

## Colors

Os tokens originais OKLCH vivem em `app/theme.css`, com versões `:root` e `.dark`. Azul identifica ações; superfícies quase brancas e seleção lavanda no tema claro tornam-se superfícies escuras com seleção azul no tema escuro. Navegação usa tokens `sidebar`. Verde indica publicação/êxito, âmbar indica atenção ou evidência sintética e vermelho indica erro. Estados têm sempre texto, além de cor.

`app/globals.css` deriva cores para links, estados e botões sem alterar os tokens fornecidos. O fundo de ação mistura 94% de `primary` com preto para dar contraste ao texto pequeno. O botão no cabeçalho alterna os temas e salva a preferência em `localStorage`; o tema é restaurado antes da hidratação. O tema inicial é claro.

## Typography

Inter/sans-serif na interface e JetBrains Mono/monospace na evidência estruturada. Merriweather/serif permanece disponível como token do tema; não é usada no dashboard. As três fontes WOFF2 são locais, com suas licenças OFL em `public/fonts`, sem requisição de fontes externas. Título da operação 28 px, seção 20 px, corpo 14 px e rótulos 13 px. Notas usam 12 px; badges e metadados de lista, 11 px. Horários e medidas usam números tabulares. Título do ponto 36 px no desktop e 28 px no celular. O espaçamento padrão entre letras é −0,01 em.

## Layout

A operação segue as referências enviadas pelo usuário: faixa da demonstração acima da aplicação, barra lateral de 216 px, busca no topo, quatro indicadores, embarques simulados e mapa com fila de ocorrências ao lado. A faixa usa fundo azul profundo e concentra play a 30×, pausa, relógio contínuo, progresso e reinício. O mapa é a área principal de trabalho, com posições reais e filtros por linha. Abrir uma ocorrência pausa a reprodução e abre um painel lateral de revisão, preservando evidências e decisão humana.

No celular, a navegação fica compacta e o mapa antecede a fila e os indicadores. Os temas, fontes e tokens globais fornecidos por Eduardo continuam os mesmos. Painéis do dashboard usam borda e raio de 14 px; botões compactos usam raio de 6–8 px. A faixa de controle aparece somente na operação. O Ponto Vivo mantém a tabela de chegadas e uma identificação do horário simulado. A visão do passageiro usa largura máxima de 480 px, próxima chegada em destaque e navegação inferior Meu ponto/Avisos/Meu cartão, respeitando a área segura do celular. A prévia na operação incorpora as rotas públicas, com seletor de ponto e alternância painel/celular.

## Elevation & Depth

Painéis do relógio, operação e cartão usam `shadow-xs` do tema: `0px 4px 15px 0px hsl(0 0% 0% / 0.07)` no claro e `0px 10px 25px 0px hsl(0 0% 0% / 0.07)` no escuro. Divisórias internas usam `border` de 1 px. Seleção usa `secondary`. Foco de teclado: contorno `ring` de 3 px com offset de 3 px.

## Shapes

Raio-base de 1,4 rem (22,4 px), conforme o tema fornecido. Painéis e campos usam o raio-base; botões usam base menos 2 px; badges e navegação usam base menos 4 px. Linhas da lista não têm arredondamento individual. Ícones são SVG de geometria simples; dados e texto conduzem a hierarquia.

## Components

Botões têm altura mínima 40 px, padding 8/14 px, estados hover e disabled. Labels precedem inputs e selects. Aviso aprovado, evidência mista e status de ocorrência usam texto explícito. A sequência de passagens alinha instante, veículo e recebimento. Ações finais distinguem publicar, encerrar sem aviso e rejeitar. O aviso público tem validade simulada e origem.

O seletor de tema mostra a ação disponível, com ícone e nome acessível. Navegação e tema compartilham o cabeçalho; no celular a navegação ocupa uma segunda linha.

Transição de fundo de 150 ms, sem animação de entrada; `prefers-reduced-motion` desativa transições. Seleção de texto, caret e scrollbars recebem cores da paleta.

## Do's and Don'ts

- Mostrar o horário como simulado e no fuso do Rio.
- Identificar embarques sintéticos e a ausência de integração com o Jaé.
- Preservar estados de carregamento, erro, vazio, resolução e decisão.
- Nunca apresentar embarques como lotação.
- Nunca apresentar a recomendação da IA como publicação já realizada.
