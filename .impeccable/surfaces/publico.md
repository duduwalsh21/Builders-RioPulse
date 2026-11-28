# Passageiro e prévia do Ponto Vivo

Modo Operate. Extensão das telas existentes solicitada por Eduardo: experiência de celular e prévia do ponto na operação da Prefeitura. Herdar Inter, azul e temas claro/escuro enviados pelo usuário. Dados vêm do mesmo relógio e dos mesmos avisos aprovados; cartão permanece fictício, com consentimento revogável.

## Direction contract

THESIS: responder quanto falta para o ônibus e qual orientação foi publicada para aquele ponto.
OWN-WORLD: tokens de app/theme.css, Inter local, horários tabulares, azul nas chegadas e âmbar nos avisos. Sem nova identidade visual.
STORY: consultar o próximo ônibus, abrir avisos e autorizar ou revogar o vínculo fictício. A Prefeitura escolhe um ponto e confere a tela pública real; antes de publicar, vê o texto como um aviso.
FIRST VIEWPORT: no celular, marca e tema, identificação da demonstração, nome do ponto e próxima chegada; navegação inferior Meu ponto/Avisos/Meu cartão. Na Prefeitura, seletor de ponto e alternância painel/celular antecedem a prévia incorporada.
FORM: seed: none (pinned). “monte a tela do usuario que usa pelo celular e na visao do admin ... pode visualizar como fico a mostra no ponto vivo”. Extensão das rotas /p e /totem e da navegação existente.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

Sem novas imagens raster. Conferir 390 e 1440 px, tema escuro, ausência de previsão, erro, troca de ponto, avisos e consentimento. A prévia usa iframe das rotas reais para evitar divergência. Os controles de reprodução ficam na operação; telas públicas mostram apenas a identificação do replay.

## Janela do Ponto Vivo

No painel `/totem`, apresentar todas as chegadas estimadas dos próximos 20 minutos, ordenadas pelo horário, sem limitar a uma linha ou a oito veículos. Priorizar GPS do replay; para as demais linhas e destinos, usar a frequência GTFS do ponto com calendário e sentido correspondentes, sempre identificada como “sem GPS” e aproximada. Não apresentar frequência como rastreamento nem substituir uma previsão GPS atrasada por uma estimativa pontual.

O acidente ativo da demonstração aparece em aviso âmbar antes da tabela, com linha, atraso e validade. O atraso integra a previsão; quando empurra a próxima chegada para além dos 20 minutos, o aviso explica por que ela ficou fora da lista. Identificar o cenário como demonstração e manter o fluxo de aprovação dos avisos oficiais. Na primeira tela, priorizar nome do ponto, alerta e várias linhas legíveis. Conferir também a largura de 1884 px enviada pelo usuário e 320 px, temas claro/escuro, lista vazia, falha e recuperação. A extensão preserva os tokens e a identidade existentes em DESIGN.md.

## Navegação e lembretes diários

Extensão solicitada em 28/11/2026: uma única aba Meu cartão, diretório Estações/pontos e aba Lembretes com ponto, linhas e horário. Usuário confirmou repetição diária e o meio de aviso mais rápido de implementar. A navegação inferior tem cinco destinos: Meu ponto, Estações/pontos, Lembretes, Trajeto e Meu cartão. Avisos oficiais permanecem no acesso contextual de Meu ponto.

Lembretes oferece formulário rotulado, linhas restritas ao ponto escolhido, horário no Rio e etapas de 30/15 minutos. Explicitar que o app precisa permanecer aberto, que a demonstração acompanha o replay e que horários GTFS são aproximados. Persistir no banco, permitir pausa/retomada/remoção e preservar entradas em erro. Avisos pendentes devem ser acessíveis também nas outras abas. A permissão de notificação do navegador é solicitada por um botão explícito.

Na revisão da Prefeitura, Passagens observadas inicia fechado com contagem de registros. Destacar Investigação com IA e Decisão do operador, com atalhos, estado de disponibilidade, sugestão revisável e botão Aprovar e publicar. Nenhuma investigação publica automaticamente. Conferir formulários, busca, vazio, erro, tema e teclado em 320/390/1440 px, preservando DESIGN.md e os tokens atuais.
