create table public.player_card_attributes (
  player_id uuid primary key references public.players on delete cascade,
  pace smallint not null default 50 check(pace between 0 and 99),
  shooting smallint not null default 50 check(shooting between 0 and 99),
  passing smallint not null default 50 check(passing between 0 and 99),
  dribbling smallint not null default 50 check(dribbling between 0 and 99),
  defending smallint not null default 50 check(defending between 0 and 99),
  physical smallint not null default 50 check(physical between 0 and 99),
  raw_pace integer not null default 50, raw_shooting integer not null default 50,
  raw_passing integer not null default 50, raw_dribbling integer not null default 50,
  raw_defending integer not null default 50, raw_physical integer not null default 50,
  updated_at timestamptz not null default now(), updated_by uuid references auth.users
);
alter table public.player_card_attributes enable row level security;
create policy card_attributes_read on public.player_card_attributes for select to authenticated
  using (exists(select 1 from public.players p where p.id=player_id and p.organization_id=public.current_org()));
grant select on public.player_card_attributes to authenticated;
create or replace function public.save_player_card_attributes(target_player uuid, pace_input integer, shooting_input integer, passing_input integer, dribbling_input integer, defending_input integer, physical_input integer)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem editar atributos'; end if;
  if not exists(select 1 from public.players where id=target_player and organization_id=public.current_org()) then raise exception 'Jogador não encontrado'; end if;
  if pace_input is null or shooting_input is null or passing_input is null or dribbling_input is null or defending_input is null or physical_input is null
    or least(pace_input,shooting_input,passing_input,dribbling_input,defending_input,physical_input)<0
    or greatest(pace_input,shooting_input,passing_input,dribbling_input,defending_input,physical_input)>99 then raise exception 'Atributos devem estar entre 0 e 99'; end if;
  insert into public.player_card_attributes(player_id,pace,shooting,passing,dribbling,defending,physical,raw_pace,raw_shooting,raw_passing,raw_dribbling,raw_defending,raw_physical,updated_by)
  values(target_player,pace_input,shooting_input,passing_input,dribbling_input,defending_input,physical_input,pace_input,shooting_input,passing_input,dribbling_input,defending_input,physical_input,auth.uid())
  on conflict(player_id) do update set pace=excluded.pace,shooting=excluded.shooting,passing=excluded.passing,dribbling=excluded.dribbling,defending=excluded.defending,physical=excluded.physical,raw_pace=excluded.raw_pace,raw_shooting=excluded.raw_shooting,raw_passing=excluded.raw_passing,raw_dribbling=excluded.raw_dribbling,raw_defending=excluded.raw_defending,raw_physical=excluded.raw_physical,updated_by=auth.uid(),updated_at=now();
end $$;
revoke all on function public.save_player_card_attributes(uuid,integer,integer,integer,integer,integer,integer) from public;
grant execute on function public.save_player_card_attributes(uuid,integer,integer,integer,integer,integer,integer) to authenticated;
