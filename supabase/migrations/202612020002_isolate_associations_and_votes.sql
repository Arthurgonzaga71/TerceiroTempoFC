-- Restrict administrative writes on association tables to the caller's
-- organization. Existing read policies continue to apply independently.
drop policy if exists team_players_admin on public.team_players;
create policy team_players_admin on public.team_players for all to authenticated
using (public.is_admin() and exists (select 1 from public.teams t where t.id=team_id and t.organization_id=public.current_org()))
with check (public.is_admin()
  and exists (select 1 from public.teams t where t.id=team_id and t.organization_id=public.current_org())
  and exists (select 1 from public.players p where p.id=player_id and p.organization_id=public.current_org())
  and exists (select 1 from public.seasons s where s.id=season_id and s.organization_id=public.current_org()));

drop policy if exists match_players_admin on public.match_players;
create policy match_players_admin on public.match_players for all to authenticated
using (public.is_admin() and exists (select 1 from public.matches m where m.id=match_id and m.organization_id=public.current_org()))
with check (public.is_admin()
  and exists (select 1 from public.matches m where m.id=match_id and m.organization_id=public.current_org())
  and exists (select 1 from public.players p where p.id=player_id and p.organization_id=public.current_org())
  and (team_id is null or exists (select 1 from public.teams t where t.id=team_id and t.organization_id=public.current_org())));

drop policy if exists stats_admin on public.player_match_stats;
create policy stats_admin on public.player_match_stats for all to authenticated
using (public.is_admin() and exists (select 1 from public.matches m where m.id=match_id and m.organization_id=public.current_org()))
with check (public.is_admin()
  and exists (select 1 from public.matches m where m.id=match_id and m.organization_id=public.current_org())
  and exists (select 1 from public.players p where p.id=player_id and p.organization_id=public.current_org()));

drop policy if exists rules_admin on public.ranking_rules;
create policy rules_admin on public.ranking_rules for all to authenticated
using (public.is_admin() and exists (select 1 from public.rankings r where r.id=ranking_id and r.organization_id=public.current_org()))
with check (public.is_admin() and exists (select 1 from public.rankings r where r.id=ranking_id and r.organization_id=public.current_org()));

drop policy if exists player_achievements_admin on public.player_achievements;
create policy player_achievements_admin on public.player_achievements for all to authenticated
using (public.is_admin() and exists (select 1 from public.players p where p.id=player_id and p.organization_id=public.current_org()))
with check (public.is_admin()
  and exists (select 1 from public.players p where p.id=player_id and p.organization_id=public.current_org())
  and exists (select 1 from public.achievements a where a.id=achievement_id and a.organization_id=public.current_org())
  and (match_id is null or exists (select 1 from public.matches m where m.id=match_id and m.organization_id=public.current_org())));

-- The aggregate RPC remains available; individual votes are private to the voter.
drop policy if exists evaluations_own_read on public.player_evaluations;
create policy evaluations_own_read on public.player_evaluations for select to authenticated
using (exists (select 1 from public.profiles p where p.id=auth.uid()
  and p.player_id=evaluator_id and p.organization_id=public.current_org()));
