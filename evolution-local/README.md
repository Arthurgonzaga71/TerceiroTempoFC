# Evolution API local

Com o Docker Desktop iniciado, execute nesta pasta:

```powershell
node setup.cjs
docker compose up -d
docker compose ps
```

A API fica disponível apenas neste computador em http://localhost:8080. A chave de acesso está no arquivo local `.env`; mantenha esse arquivo privado e preserve-o junto com os volumes do Docker. Para reiniciar os serviços, execute `docker compose up -d`; para parar, execute `docker compose stop`.

Esta instalação é independente do bot existente. A integração do RankBall e a migração de comandos e enquetes ainda precisam ser implementadas e testadas antes de trocar o bot.

O modo experimental do bot pode ser iniciado com `node start-bot.cjs`. Em outro terminal, `node start-panel.cjs` abre o painel para a porta de teste. Ele usa as portas 3200, 3201 e 3202 e mantém as automações e o envio de enquetes desativados até que os votos tenham sido validados. Feche outro painel antes de abrir o painel de teste. Esse processo não deve ser usado simultaneamente com outro bot conectado à mesma conta. A conexão pela Evolution e os comandos precisam ser testados com um WhatsApp de teste antes de colocá-lo em uso.
