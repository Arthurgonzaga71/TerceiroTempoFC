-- RESET TOTAL DO RANKBALL
-- Apaga jogadores, contas, partidas, estatísticas, presenças e dados do bot.
-- PRESERVA: organizations e access_keys.
-- Execute somente no SQL Editor do projeto correto.

begin;

do $$
declare targets text;
begin
  select string_agg(format('public.%I',tablename),', ' order by tablename) into targets
  from pg_tables
  where schemaname='public' and tablename=any(array[
    'activity_feed','achievements','audit_logs','competitions','match_attendance',
    'match_guests','match_players','matches','notification_outbox','notification_reads',
    'notifications','player_achievements','player_match_stats','players','positions',
    'profiles','push_subscriptions','ranking_counters','ranking_rules','rankings','seasons',
    'team_draws','team_players','teams','user_devices','weekly_award_options',
    'weekly_award_polls','weekly_award_votes','weekly_awards','whatsapp_groups',
    'whatsapp_message_log','whatsapp_player_links'
  ]);
  if targets is not null then execute 'truncate table '||targets||' restart identity cascade'; end if;
end $$;

-- Remove todos os logins do Supabase Auth. O próximo cadastro cria uma conta nova.
delete from auth.users;

commit;

-- Conferência: estes valores devem ser zero.
select
  (select count(*) from auth.users) as usuarios,
  (select count(*) from public.players) as jogadores,
  (select count(*) from public.profiles) as perfis,
  (select count(*) from public.matches) as partidas;
