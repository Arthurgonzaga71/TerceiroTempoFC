-- Mantém no calendário apenas as partidas automáticas futuras, no fuso da Bahia.
create or replace function public.generate_weekly_matches(months_ahead integer default 12)
returns integer language plpgsql security definer set search_path=public,auth as $$
declare game_day date; generated integer:=0; target_org uuid:=public.current_org(); start_time timestamptz; local_today date:=timezone('America/Bahia',now())::date;
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem gerar partidas'; end if;
  if months_ahead not between 1 and 24 then raise exception 'Informe entre 1 e 24 meses'; end if;

  delete from public.matches
  where organization_id=target_org and generated_automatically=true and status='SCHEDULED' and starts_at<now();

  for game_day in select d::date from generate_series(local_today,(local_today + make_interval(months=>months_ahead))::date,'1 day') d where extract(isodow from d)=1 loop
    start_time:=(game_day::timestamp + time '20:00') at time zone 'America/Bahia';
    if start_time>=now() and not exists(select 1 from public.matches where organization_id=target_org and starts_at=start_time) then
      insert into public.matches(organization_id,starts_at,ends_at,title,status,generated_automatically)
      values(target_org,start_time,(game_day::timestamp + time '22:00') at time zone 'America/Bahia','Partida semanal','SCHEDULED',true);
      generated:=generated+1;
    end if;
  end loop;
  return generated;
end $$;

revoke all on function public.generate_weekly_matches(integer) from public;
grant execute on function public.generate_weekly_matches(integer) to authenticated;
