-- Apply the active-player rule to app, bot, and administrative writes alike.
create or replace function public.require_active_attendance_player() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if exists(select 1 from public.matches where id=new.match_id and status='SCHEDULED')
     and not exists(select 1 from public.players p join public.matches m on m.organization_id=p.organization_id where p.id=new.player_id and m.id=new.match_id and p.active) then
    raise exception 'Somente mensalistas ativos podem confirmar presença';
  end if;
  return new;
end $$;
create trigger attendance_active_player before insert or update of status,player_id,match_id on public.match_attendance
for each row execute function public.require_active_attendance_player();

-- Match events remain independent of ratings; preserve existing rating values.
create or replace function public.record_match_stat(target_match uuid, target_player uuid, metric text, amount integer default 1)
returns integer language plpgsql security definer set search_path=public as $$
declare new_value integer;
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem registrar estatísticas'; end if;
  if metric not in ('goals','assists','saves','penalties_saved','yellow_cards','blue_cards','red_cards','own_goals') then raise exception 'Estatística inválida'; end if;
  if not exists(select 1 from public.matches where id=target_match and organization_id=public.current_org() and status='LIVE') then raise exception 'Inicie a partida antes de registrar estatísticas'; end if;
  if not exists(select 1 from public.players where id=target_player and organization_id=public.current_org()) then raise exception 'Jogador não encontrado'; end if;
  insert into public.player_match_stats(match_id,player_id) values(target_match,target_player) on conflict(match_id,player_id) do nothing;
  execute format('update public.player_match_stats set %I=greatest(0,%I+$1) where match_id=$2 and player_id=$3 returning %I',metric,metric,metric) into new_value using amount,target_match,target_player;
  return new_value;
end $$;
