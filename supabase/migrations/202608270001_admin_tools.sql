-- Contadores rápidos de ranking e formação automática de times.
create table if not exists public.ranking_counters(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  player_id uuid not null references public.players on delete cascade,
  metric text not null check(metric in(
    'goals','assists','wins','draws','losses','matches','mvp_count',
    'yellow_cards','red_cards','blue_cards','saves','penalties_saved',
    'tackles','interceptions','dribbles','fouls','own_goals'
  )),
  value integer not null default 0 check(value>=0),
  updated_at timestamptz not null default now(),
  unique(organization_id,player_id,metric)
);

create table if not exists public.team_draws(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  name text not null default 'Formação do dia',
  teams jsonb not null,
  player_ids uuid[] not null,
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

alter table public.ranking_counters enable row level security;
alter table public.team_draws enable row level security;
create policy "counter_read" on public.ranking_counters for select to authenticated using(organization_id=current_org());
create policy "counter_admin" on public.ranking_counters for all to authenticated using(organization_id=current_org() and is_admin()) with check(organization_id=current_org() and is_admin());
create policy "draw_read" on public.team_draws for select to authenticated using(organization_id=current_org());
create policy "draw_admin" on public.team_draws for all to authenticated using(organization_id=current_org() and is_admin()) with check(organization_id=current_org() and is_admin());

grant select on public.ranking_counters,public.team_draws to authenticated;
grant insert,update,delete on public.ranking_counters,public.team_draws to authenticated;

create or replace function public.increment_ranking_counter(target_player uuid,target_metric text,amount integer default 1)
returns integer language plpgsql security definer set search_path=public as $$
declare oid uuid; new_value integer;
begin
  if not is_admin() then raise exception 'Apenas administradores podem alterar rankings'; end if;
  if target_metric not in('goals','assists','wins','draws','losses','matches','mvp_count','yellow_cards','red_cards','blue_cards','saves','penalties_saved','tackles','interceptions','dribbles','fouls','own_goals') then raise exception 'Modalidade inválida'; end if;
  select organization_id into oid from players where id=target_player and organization_id=current_org();
  if oid is null then raise exception 'Jogador não encontrado'; end if;
  insert into ranking_counters(organization_id,player_id,metric,value)
  values(oid,target_player,target_metric,greatest(amount,0))
  on conflict(organization_id,player_id,metric) do update
  set value=greatest(0,ranking_counters.value+amount),updated_at=now()
  returning value into new_value;
  insert into audit_logs(organization_id,admin_id,table_name,record_id,action,new_value)
  values(oid,auth.uid(),'ranking_counters',target_player,'INCREMENT',jsonb_build_object('metric',target_metric,'amount',amount,'value',new_value));
  return new_value;
end$$;
revoke all on function public.increment_ranking_counter(uuid,text,integer) from public;
grant execute on function public.increment_ranking_counter(uuid,text,integer) to authenticated;

create or replace view public.ranking_counter_totals with(security_invoker=true) as
select p.id player_id,p.first_name,p.last_name,p.nickname,p.photo_url,p.primary_position,
       c.metric,c.value
from players p join ranking_counters c on c.player_id=p.id;
grant select on public.ranking_counter_totals to authenticated;

create or replace function public.save_team_draw(draw_name text,draw_teams jsonb,draw_player_ids uuid[])
returns uuid language plpgsql security definer set search_path=public as $$
declare result uuid;
begin
  if not is_admin() then raise exception 'Apenas administradores podem salvar formações'; end if;
  insert into team_draws(organization_id,name,teams,player_ids,created_by)
  values(current_org(),coalesce(nullif(trim(draw_name),''),'Formação do dia'),draw_teams,draw_player_ids,auth.uid()) returning id into result;
  return result;
end$$;
revoke all on function public.save_team_draw(text,jsonb,uuid[]) from public;
grant execute on function public.save_team_draw(text,jsonb,uuid[]) to authenticated;
