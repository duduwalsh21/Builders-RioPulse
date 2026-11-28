# Navegação do passageiro e lembretes diários

Abra `/p/2020O00082C0` e entre com o perfil Passageiro da demonstração. A navegação reúne Meu ponto, Estações/pontos, Lembretes, Trajeto e Meu cartão. Avisos oficiais continuam acessíveis por “Avisos do seu ponto”, em Meu ponto.

Em Estações/pontos, busque pelo nome ou código do cadastro GTFS e selecione um ponto para consultar suas chegadas. Em Lembretes, escolha o ponto de embarque, uma ou mais linhas que atendem a esse ponto e um horário. O cadastro repete todos os dias no fuso do Rio. É possível pausar, retomar e remover.

Cada linha acompanha a primeira chegada estimada a partir do horário informado, dentro das 24 horas seguintes. As etapas são de 30 e 15 minutos antes dessa estimativa. Calendários e exceções do GTFS são respeitados; dados GPS próximos da viagem programada têm preferência. Sem GPS, o aviso identifica a frequência GTFS como aproximação. A primeira etapa fixa a chegada acompanhada, evitando trocar de veículo na segunda etapa. Uma perda de GPS não cria uma chegada confirmada.

O processamento ocorre a cada atualização da tela do passageiro, inclusive fora da aba Lembretes. O relógio é o do replay de 21/11/2026: pausá-lo também pausa a aproximação dos ônibus. Se a tela abrir tarde, aparece somente a etapa ainda útil, sem avisos duplicados de 30 e 15 minutos ao mesmo tempo. A aceleração do replay e mudanças de estimativa podem fazer o aviso aparecer depois do limiar exato.

Os avisos aparecem no app aberto. “Ativar notificações do navegador” solicita a permissão do usuário; quando concedida, o service worker exibe também a notificação do sistema. Isso não agenda entregas com o app fechado e não depende de um serviço de push. A implementação segue a [documentação da Notifications API](https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API/Using_the_Notifications_API), usando `ServiceWorkerRegistration.showNotification` para compatibilidade com navegadores móveis.

Os cadastros e avisos ficam em `agenda_lembrete` e `notificacao_lembrete`, criadas pela migração `0006_agenda_diaria`, com RLS habilitada. A API exige a sessão de demonstração, valida a origem das alterações e limita a gravação às linhas do ponto. A chave única de agenda/rodada/dia/linha/etapa evita duplicatas; leituras e alterações são restritas ao usuário da demonstração. Os lembretes avulsos confirmados pelo chat continuam compatíveis com sua API original.

Na Prefeitura, Passagens observadas inicia recolhido. Atalhos levam à investigação e à decisão; investigar, aceitar a sugestão e aprovar a publicação continuam sendo ações separadas.

Validação: `npm run test:lembretes` cobre horários, etapas, recorrência, meia-noite, calendário, GPS e perda de posição. `CHROMIUM_PATH=/caminho/do/chromium npm run test:navegacao` verifica cadastro e persistência no banco com limpeza do registro de teste, busca/troca de ponto, navegação, notificações e falhas. As ações de IA e publicação desse teste são interceptadas somente no navegador.
