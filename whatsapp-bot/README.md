# Bot WhatsApp do RankBall

Serviço Node.js separado, executado com o segundo número de WhatsApp do Baba. O Supabase é a fonte oficial; o bot somente envia comandos e lê o estado atual.

## Estrutura para o Render

```
render.yaml                 # Blueprint do Render, na raiz do repositório
whatsapp-bot/
  package.json              # dependências e comando npm start
  .env.example              # somente modelo de variáveis locais
  .gitignore                # protege sessão e segredos
  src/index.mjs             # processo Baileys + sincronização Supabase
```

No Render, crie um **Blueprint** apontando para `render.yaml`. Ele já cria um Background Worker com `rootDir: whatsapp-bot` e disco persistente em `/var/data`. Preencha apenas os dois segredos pedidos pelo Render: `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`.

## Preparação

1. Execute a migration `202611230008_whatsapp_baileys.sql` no Supabase.
2. Copie `.env.example` para `.env` e informe a URL e a **service role key** do Supabase. Nunca use essa chave no frontend.
3. Cadastre o JID do grupo e os vínculos jogador/número. O JID normalmente tem o formato `5511999999999@s.whatsapp.net`; grupos usam o formato `123456@g.us`.
4. Em um servidor Node 20+, execute `npm install` e `npm start` dentro desta pasta. Leia o QR com o segundo número em WhatsApp > Dispositivos conectados.

## Comandos

- `!vou`, `!presente` ou `!confirmo`: confirma presença na próxima partida.
- `!naovou` ou `!não vou`: registra ausência; `!lesao` informa lesão ou doença.
- `!lista`, `!resumo`, `!confirmados`, `!pendentes` e `!ausentes`: consultam a lista.
- `!convidado Nome`, `!meusconvidados` e `!removerconvidado Nome`: indicam, consultam e removem seus convidados.
- `!estatisticas`, `!gols`, `!assistencias`, `!partidas`, `!craque`, `!media` e `!ultimojogo`: consultam o histórico.
- `!ger`, `!atributos`, `!perfil`, `!rankinggols`, `!rankingassistencias` e `!minhaposicao`: consultam dados do jogador e rankings.
- `!mensalidade` e `!pix` funcionam apenas no privado. Configure `APP_URL` para que `!perfil` forneça um link.
- `!ajuda` ou `!comandos`: mostra a lista atualizada. Todos os comandos exigem `!`.

O bot aceita mensagens privadas de números vinculados e mensagens do grupo cadastrado. Mudanças realizadas pelo app são recebidas em tempo real e confirmadas ao número vinculado.

As migrações `202612020003_mvp_poll_pages.sql`, `202612020004_whatsapp_idempotent_guest.sql` e `202612020005_whatsapp_presence_polls.sql` devem ser aplicadas antes de iniciar esta versão. A votação geral de craque inclui os jogadores ativos de todas as posições; caso haja mais de 12 candidatos, é dividida em partes e cada pessoa deve votar em apenas uma delas. A apuração considera no máximo um voto por pessoa em cada categoria.

## Cadastro inicial no banco

Ao receber uma mensagem, o terminal mostra `chatJid` e `senderJid`. Com esses valores, o administrador pode cadastrar o grupo e vincular cada jogador:

```sql
insert into public.whatsapp_groups(organization_id,group_jid,name)
select id, 'COLE_O_CHAT_JID_DO_GRUPO', 'Baba'
from public.organizations where slug='rankball';

insert into public.whatsapp_player_links(organization_id,player_id,whatsapp_jid)
select o.id, 'ID_DO_JOGADOR', '5511999999999@s.whatsapp.net'
from public.organizations o where o.slug='rankball'
on conflict (organization_id,player_id) do update
set whatsapp_jid=excluded.whatsapp_jid, active=true, linked_at=now();
```
