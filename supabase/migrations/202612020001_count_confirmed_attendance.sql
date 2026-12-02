-- A confirmação registra uma previsão de presença. A partida passa a contar
-- quando o administrador a encerra, inclusive para quem não teve gols ou
-- outras estatísticas lançadas. O histórico anterior não é reprocessado.
create or replace function public.record_confirmed_attendance_on_finish()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status is distinct from 'FINISHED' and new.status = 'FINISHED' then
    insert into public.player_match_stats (match_id, player_id)
    select new.id, attendance.player_id
    from public.match_attendance attendance
    join public.players player on player.id = attendance.player_id
      and player.organization_id = new.organization_id
    where attendance.match_id = new.id
      and attendance.status = 'CONFIRMED'
    on conflict (match_id, player_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists record_confirmed_attendance_on_finish on public.matches;
create trigger record_confirmed_attendance_on_finish
  after update of status on public.matches
  for each row execute function public.record_confirmed_attendance_on_finish();

revoke all on function public.record_confirmed_attendance_on_finish() from public, anon, authenticated;
