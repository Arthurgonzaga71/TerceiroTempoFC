-- Inactive players retain their history but cannot confirm future attendance.
create or replace function public.set_my_attendance(target_match uuid, attendance_status text)
returns void language plpgsql security definer set search_path=public as $$
declare current_player uuid;
begin
  select p.player_id into current_player from public.profiles p
    join public.players player on player.id=p.player_id and player.organization_id=p.organization_id
    where p.id=auth.uid() and p.organization_id=public.current_org() and player.active;
  if current_player is null then raise exception 'Somente mensalistas ativos podem confirmar presença'; end if;
  if attendance_status not in ('CONFIRMED','DECLINED') then raise exception 'Status de presença inválido'; end if;
  if not exists(select 1 from public.matches where id=target_match and organization_id=public.current_org() and status='SCHEDULED') then raise exception 'Partida indisponível para confirmação'; end if;
  insert into public.match_attendance(match_id,player_id,status,source) values(target_match,current_player,attendance_status,'APP')
  on conflict(match_id,player_id) do update set status=excluded.status,source='APP',updated_at=now();
end $$;
