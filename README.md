# RankBall

PWA de rankings e estatísticas de futebol construída com React, TypeScript, Vite, Tailwind, Supabase, Recharts e Lucide.

## Rodar localmente

1. Crie um projeto no Supabase e execute `supabase/migrations/202608260001_rankball.sql` no SQL Editor.
2. Copie `.env.example` para `.env` e preencha a URL e a chave `anon` pública.
3. Rode `npm install` e `npm run dev`.

Para o primeiro administrador, crie o usuário em Authentication, cadastre uma organização e depois atualize `profiles.organization_id` e `profiles.role` para `ADMIN` pelo SQL Editor. A chave `service_role` nunca deve ser colocada no frontend.

## Deploy

Importe o repositório na Vercel, configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` e publique. O service worker e o manifesto PWA são gerados no build.

Deploy de produção configurado pela branch `main`.

As chaves de acesso devem ser cadastradas diretamente no Supabase e não devem ser incluídas no repositório. Se a função de administração usar uma senha padrão para jogadores, configure o segredo `DEFAULT_PLAYER_PASSWORD` nas Edge Functions do Supabase; prefira senhas individuais.
