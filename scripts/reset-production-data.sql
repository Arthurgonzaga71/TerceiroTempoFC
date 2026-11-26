-- LIMPEZA DE PRODUÇÃO DO RANKBALL
-- Execute uma única vez no SQL Editor do projeto correto no Supabase.
-- Preserva apenas organizations e access_keys para permitir novos cadastros.

begin;

-- IMPORTANTE: arquivos dos buckets `players` e `team-crests` devem ser
-- removidos pela tela Storage do Supabase. O banco bloqueia DELETE direto
-- em storage.objects para evitar arquivos órfãos.

-- Dados do produto. A lista explícita evita apagar configuração estrutural.
truncate table
  public.push_subscriptions,
  public.notifications,
  public.player_achievements,
  public.player_match_stats,
  public.match_players,
  public.team_players,
  public.ranking_rules,
  public.ranking_counters,
  public.team_draws,
  public.activity_feed,
  public.audit_logs,
  public.matches,
  public.rankings,
  public.achievements,
  public.competitions,
  public.profiles,
  public.teams,
  public.players,
  public.positions,
  public.seasons
restart identity cascade;

-- Contas de acesso antigas. O trigger de auth removerá resíduos relacionados.
delete from auth.users;

commit;

-- Conferência: todos os totais abaixo devem retornar zero.
select
  (select count(*) from auth.users) as usuarios,
  (select count(*) from public.players) as jogadores,
  (select count(*) from public.matches) as partidas,
  (select count(*) from public.rankings) as rankings,
  (select count(*) from public.notifications) as notificacoes;
