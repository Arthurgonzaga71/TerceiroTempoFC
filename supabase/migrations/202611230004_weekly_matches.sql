-- Partidas semanais, presenças e convidados.
alter table public.matches
  add column if not exists ends_at timestamptz,
  add column if not exists title text not null default 'Partida semanal',
  add column if not exists generated_automatically boolean not null default false;
alter table public.matches alter column home_team_id drop not null;
alter table public.matches alter column away_team_id drop not null;

create table if not exists public.match_attendance(
  match_id uuid not null references public.matches on delete cascade,
  player_id uuid not null references public.players on delete cascade,
  status text not null default 'PENDING' check(status in('PENDING','CONFIRMED','DECLINED')),
  source text not null default 'APP' check(source in('APP','WHATSAPP','ADMIN')),
  updated_at timestamptz not null default now(),
  primary key(match_id,player_id)
);
create table if not exists public.match_guests(
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches on delete cascade,
  invited_by_player_id uuid not null references public.players on delete cascade,
  name text not null check(length(trim(name)) >= 2),
  position text,
  confirmed boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists match_attendance_match_idx on public.match_attendance(match_id,status);
create index if not exists match_guests_match_idx on public.match_guests(match_id);

alter table public.match_attendance enable row level security;
alter table public.match_guests enable row level security;
drop policy if exists attendance_org_read on public.match_attendance;
create policy attendance_org_read on public.match_attendance for select to authenticated using(exists(select 1 from public.matches m where m.id=match_id and m.organization_id=public.current_org()));
drop policy if exists guests_org_read on public.match_guests;
create policy guests_org_read on public.match_guests for select to authenticated using(exists(select 1 from public.matches m where m.id=match_id and m.organization_id=public.current_org()));

create or replace function public.generate_weekly_matches(months_ahead integer default 12)
returns integer language plpgsql security definer set search_path=public as $$
declare game_day date; generated integer:=0; target_org uuid:=public.current_org();
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem gerar partidas'; end if;
  if months_ahead not between 1 and 24 then raise exception 'Informe entre 1 e 24 meses'; end if;
  for game_day in select d::date from generate_series(current_date,(current_date + make_interval(months=>months_ahead))::date,'1 day') d where extract(isodow from d)=1 loop
    if not exists(select 1 from public.matches where organization_id=target_org and starts_at=(game_day::timestamp + time '20:00') at time zone 'America/Bahia') then
      insert into public.matches(organization_id,starts_at,ends_at,title,status,generated_automatically)
      values(target_org,(game_day::timestamp + time '20:00') at time zone 'America/Bahia',(game_day::timestamp + time '22:00') at time zone 'America/Bahia','Partida semanal','SCHEDULED',true);
      generated:=generated+1;
    end if;
  end loop;
  return generated;
end $$;

create or replace function public.create_extra_match(match_day date, venue_input text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare result uuid;
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem criar partidas'; end if;
  if match_day < current_date then raise exception 'Não é possível criar uma partida no passado'; end if;
  insert into public.matches(organization_id,starts_at,ends_at,title,venue,status,generated_automatically)
  values(public.current_org(),(match_day::timestamp + time '20:00') at time zone 'America/Bahia',(match_day::timestamp + time '22:00') at time zone 'America/Bahia','Partida extra',nullif(trim(venue_input),''),'SCHEDULED',false)
  returning id into result;
  return result;
end $$;

create or replace function public.set_my_attendance(target_match uuid, attendance_status text)
returns void language plpgsql security definer set search_path=public as $$
declare current_player uuid;
begin
  select player_id into current_player from public.profiles where id=auth.uid() and organization_id=public.current_org();
  if current_player is null then raise exception 'Perfil de jogador não encontrado'; end if;
  if attendance_status not in('CONFIRMED','DECLINED') then raise exception 'Status de presença inválido'; end if;
  if not exists(select 1 from public.matches where id=target_match and organization_id=public.current_org() and status='SCHEDULED') then raise exception 'Partida indisponível para confirmação'; end if;
  insert into public.match_attendance(match_id,player_id,status,source) values(target_match,current_player,attendance_status,'APP')
  on conflict(match_id,player_id) do update set status=excluded.status,source='APP',updated_at=now();
end $$;

create or replace function public.add_match_guest(target_match uuid, guest_name text, guest_position text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare current_player uuid; result uuid;
begin
  select player_id into current_player from public.profiles where id=auth.uid() and organization_id=public.current_org();
  if current_player is null then raise exception 'Perfil de jogador não encontrado'; end if;
  if not exists(select 1 from public.matches where id=target_match and organization_id=public.current_org() and status='SCHEDULED') then raise exception 'Partida indisponível'; end if;
  insert into public.match_guests(match_id,invited_by_player_id,name,position) values(target_match,current_player,trim(guest_name),nullif(trim(guest_position),'')) returning id into result;
  return result;
end $$;

create or replace function public.start_match(target_match uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem iniciar partidas'; end if;
  update public.matches set status='LIVE' where id=target_match and organization_id=public.current_org() and status='SCHEDULED';
  if not found then raise exception 'Partida não encontrada ou não está agendada'; end if;
end $$;

create or replace function public.record_match_stat(target_match uuid, target_player uuid, metric text, amount integer default 1)
returns integer language plpgsql security definer set search_path=public as $$
declare new_value integer; target_column text;
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem registrar estatísticas'; end if;
  if metric not in('goals','assists','saves','penalties_saved','yellow_cards','blue_cards','own_goals') then raise exception 'Estatística inválida'; end if;
  if not exists(select 1 from public.matches where id=target_match and organization_id=public.current_org() and status='LIVE') then raise exception 'Inicie a partida antes de registrar estatísticas'; end if;
  if not exists(select 1 from public.players where id=target_player and organization_id=public.current_org()) then raise exception 'Jogador não encontrado'; end if;
  insert into public.player_match_stats(match_id,player_id) values(target_match,target_player) on conflict(match_id,player_id) do nothing;
  execute format('update public.player_match_stats set %I=greatest(0,%I+$1) where match_id=$2 and player_id=$3 returning %I',metric,metric,metric) into new_value using amount,target_match,target_player;
  return new_value;
end $$;

create or replace function public.finish_match(target_match uuid, home_score_input smallint default null, away_score_input smallint default null, mvp_input uuid default null)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem finalizar partidas'; end if;
  update public.matches set status='FINISHED',home_score=home_score_input,away_score=away_score_input,mvp_player_id=mvp_input where id=target_match and organization_id=public.current_org() and status='LIVE';
  if not found then raise exception 'Partida não encontrada ou não está em andamento'; end if;
end $$;

create or replace function public.update_my_profile(full_name_input text, position_input text, avatar_input text default null)
returns void language plpgsql security definer set search_path=public as $$
declare current_player uuid; parts text[];
begin
  if length(trim(full_name_input))<2 then raise exception 'Informe seu nome completo'; end if;
  select player_id into current_player from public.profiles where id=auth.uid();
  if current_player is null then raise exception 'Perfil de jogador não encontrado'; end if;
  parts:=regexp_split_to_array(trim(full_name_input),'\s+');
  update public.players set first_name=parts[1],last_name=case when array_length(parts,1)>1 then array_to_string(parts[2:array_length(parts,1)],' ') else '' end,primary_position=coalesce(nullif(trim(position_input),''),primary_position),photo_url=coalesce(nullif(trim(avatar_input),''),photo_url),updated_at=now() where id=current_player;
  update public.profiles set full_name=trim(full_name_input),avatar_url=coalesce(nullif(trim(avatar_input),''),avatar_url) where id=auth.uid();
end $$;

revoke all on function public.generate_weekly_matches(integer),public.create_extra_match(date,text),public.set_my_attendance(uuid,text),public.add_match_guest(uuid,text,text),public.start_match(uuid),public.record_match_stat(uuid,uuid,text,integer),public.finish_match(uuid,smallint,smallint,uuid),public.update_my_profile(text,text,text) from public;
grant execute on function public.generate_weekly_matches(integer),public.create_extra_match(date,text),public.set_my_attendance(uuid,text),public.add_match_guest(uuid,text,text),public.start_match(uuid),public.record_match_stat(uuid,uuid,text,integer),public.finish_match(uuid,smallint,smallint,uuid),public.update_my_profile(text,text,text) to authenticated;

create or replace view public.match_overview with(security_invoker=true) as
-- Mantém as colunas originais na mesma ordem; os campos novos entram ao final.
select m.id,m.starts_at,m.venue,m.status,h.name home_team,a.name away_team,m.home_score,m.away_score,
  m.ends_at,m.title,m.generated_automatically,
  (select count(*)::int from public.match_attendance ma where ma.match_id=m.id and ma.status='CONFIRMED') confirmed_count,
  (select count(*)::int from public.match_guests mg where mg.match_id=m.id and mg.confirmed) guest_count
from public.matches m left join public.teams h on h.id=m.home_team_id left join public.teams a on a.id=m.away_team_id;
grant select on public.match_overview to authenticated;

-- A view player_totals existente possui campos adicionais no banco de produção.
-- Ela é preservada para evitar remover colunas ou quebrar relatórios já publicados.

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='match_attendance') then
    alter publication supabase_realtime add table public.match_attendance;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='match_guests') then
    alter publication supabase_realtime add table public.match_guests;
  end if;
end $$;
