-- Corrige partidas automáticas já gravadas à meia-noite UTC para 20h no fuso Bahia.
update public.matches
set starts_at=make_timestamptz(extract(year from starts_at at time zone 'UTC')::int,extract(month from starts_at at time zone 'UTC')::int,extract(day from starts_at at time zone 'UTC')::int,20,0,0,'America/Bahia'),
    ends_at=make_timestamptz(extract(year from starts_at at time zone 'UTC')::int,extract(month from starts_at at time zone 'UTC')::int,extract(day from starts_at at time zone 'UTC')::int,22,0,0,'America/Bahia')
where generated_automatically=true and status='SCHEDULED';

create or replace function public.generate_weekly_matches(months_ahead integer default 12)
returns integer language plpgsql security definer set search_path=public,auth as $$
declare game_day date; generated integer:=0; target_org uuid:=public.current_org(); start_time timestamptz; local_today date:=timezone('America/Bahia',now())::date;
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem gerar partidas'; end if;
  if months_ahead not between 1 and 24 then raise exception 'Informe entre 1 e 24 meses'; end if;
  delete from public.matches where organization_id=target_org and generated_automatically=true and status='SCHEDULED' and starts_at<now();
  for game_day in select d::date from generate_series(local_today,(local_today + make_interval(months=>months_ahead))::date,'1 day') d where extract(isodow from d)=1 loop
    start_time:=make_timestamptz(extract(year from game_day)::int,extract(month from game_day)::int,extract(day from game_day)::int,20,0,0,'America/Bahia');
    if start_time>=now() and not exists(select 1 from public.matches where organization_id=target_org and starts_at=start_time) then
      insert into public.matches(organization_id,starts_at,ends_at,title,status,generated_automatically)
      values(target_org,start_time,make_timestamptz(extract(year from game_day)::int,extract(month from game_day)::int,extract(day from game_day)::int,22,0,0,'America/Bahia'),'Partida semanal','SCHEDULED',true);
      generated:=generated+1;
    end if;
  end loop;
  return generated;
end $$;
