# Painel do bot RankBall

Publique esta pasta como um projeto estático separado na Vercel. O serviço do bot deve ser publicado em um servidor persistente, como o serviço definido em `../render.yaml`.

Antes de iniciar o serviço no Render, execute a migration `supabase/migrations/202611270001_whatsapp_auth_state.sql` no Supabase. No serviço do bot, configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `BOT_QR_TOKEN` (segredo aleatório de pelo menos 24 caracteres), `BOT_AUTH_STORE=supabase` e `PANEL_ORIGIN` (a origem HTTPS exata do painel, sem barra final). A tabela da sessão deve ser acessível somente pela service role; nunca coloque essa chave no painel ou no navegador.

No painel, informe a URL HTTPS do serviço e o valor de `BOT_QR_TOKEN`. O controlador inicia o bot quando o serviço é reiniciado; o botão de desligar para apenas o bot. O plano gratuito pode hibernar após inatividade e o painel não garante funcionamento contínuo. Não execute duas instâncias com a mesma sessão do WhatsApp ao mesmo tempo.
