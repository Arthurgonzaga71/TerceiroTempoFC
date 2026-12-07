# Painel local do bot

No computador com Node.js e a pasta do projeto, instale as dependências do bot em `whatsapp-bot` e do painel nesta pasta (`npm install`). Mantenha `whatsapp-bot/.env` configurado e execute `npm start` em `bot-desktop` ou abra `Iniciar-painel.cmd` no Windows.

O painel conecta ao controlador local existente ou inicia um novo em segundo plano. O QR é atualizado automaticamente, sem mostrar o token na janela. Fechar a janela mantém o painel na área de notificação; o bot continua em execução. Ao iniciar um controlador novo, o painel usa a sessão local existente e não habilita automações de envio automaticamente. O painel depende das pastas do projeto e não é um instalador independente.
