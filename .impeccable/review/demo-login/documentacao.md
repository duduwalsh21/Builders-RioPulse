# Verificação documental — login e cenários

Resultado: extensão compatível com o tema vigente. `DESIGN.md` e `.impeccable/design.json` preservados; nenhuma atualização do sistema é necessária para esta entrega. Este relatório é a única escrita desta verificação.

Fontes verificadas: `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json`, `.impeccable/surfaces/login-demo.md`, `app/theme.css`, `app/globals.css`, `app/dashboard.css`, `app/ponto.css`, `app/layout.tsx`, `app/demo-acesso.css`, `app/login/page.tsx`, `app/login/tela.tsx`, `app/cenarios-demo.tsx` e `app/perfil-demo.tsx`. Inspeção visual dos arquivos existentes `desktop.png`, `login-escuro-390.png` e `cenarios-390.png` nesta pasta. Sem navegador, chamadas de IA ou mutações de dados.

## Evidências

- O novo CSS usa `card`, `border`, `secondary`, `secondary-foreground`, `ring`, `link-foreground`, `muted` e `radius`; não redefine a paleta, as fontes ou os tokens globais. `app/theme.css` continua com Inter, cores OKLCH e raio-base de 1,4 rem nos dois temas.
- O login herda campos, botão primário, foco e estados disabled do CSS global. Usa título de 36 px no desktop e 28 px no celular, seções de 20 px e notas de 12 px. A seleção de perfil combina texto, ícone SVG e `aria-pressed`; erros usam `role="alert"`.
- O contrato de superfície aparece no artefato: marca e seletor de tema, introdução ao lado do formulário no desktop, uma coluna no celular, papéis Passageiro/Prefeitura, credenciais fictícias visíveis e link público para o Ponto Vivo. As capturas mostram a continuidade da identidade nos temas claro e escuro.
- Cenários usam superfície com borda, raio do tema, linhas separadas e ícones SVG. Acidente, trânsito e pane têm descrição fictícia, minutos simulados e ações explícitas. O texto preserva a aprovação humana antes do aviso ao passageiro. O componente de perfil identifica a demonstração e oferece troca de perfil.
- Não foram introduzidos rasters de produto nos artefatos inspecionados. As imagens nesta pasta são capturas de revisão; não há nova proveniência de imagem de produto a registrar.

## Resumo do sistema

1. Paleta: azul de ação, neutros claros/escuros e cores semânticas derivados dos tokens OKLCH existentes.
2. Tipografia: Inter; hierarquia desta extensão em 36/28/20/16/14/13/12 px, sem nova família.
3. Formas: painéis com `var(--radius)` de 1,4 rem e controles herdados do sistema global.
4. Interação: foco `ring` de 3 px, estados de progresso/erro/disabled e ações de no mínimo 40 px.
5. Regras vigentes: horário e incidentes identificados como simulados, evidência antes da decisão, publicação dependente de aprovação humana. Nenhuma regra nomeada nova.

## Drift anterior preservado

O sidecar representa o campo com raio-base menos 2 px, enquanto o CSS global e a seção Shapes de `DESIGN.md` usam o raio-base; essa diferença já existe em `HEAD`. Seus breakpoints 600/900 px também não cobrem os breakpoints de dashboard e passageiro já existentes. A seção Layout registra exceções de raio de 14 px nos painéis e 6–8 px nos controles compactos, mas Shapes descreve a regra-base de forma geral. Não foram corrigidos nem promovidos a novas regras nesta extensão ordinária.

Os avisos do detector sobre 36 e 12 px refletem a ausência desses tamanhos no frontmatter, embora estejam descritos na prosa de Typography. O tamanho de 16 px já aparece em `app/ponto.css` anterior a esta entrega; aqui atende à introdução e aos campos. São diferenças documentais anteriores, sem necessidade de alterar o sistema para acomodar esta superfície.
