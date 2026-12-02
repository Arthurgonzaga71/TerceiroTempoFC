-- The card GER gains fractional points; the six editable attributes stay unchanged.
drop trigger if exists card_attributes_from_stats on public.player_match_stats;
drop trigger if exists card_attributes_from_counters on public.ranking_counters;
drop trigger if exists card_attributes_from_match_mvp on public.matches;

create table public.card_ger_bonus (
  player_id uuid primary key references public.players on delete cascade,
  bonus numeric(12,2) not null default 0 check (bonus >= 0)
);
alter table public.card_ger_bonus enable row level security;
create policy card_ger_bonus_read on public.card_ger_bonus for select to authenticated
  using (exists(select 1 from public.players p where p.id=player_id and p.organization_id=public.current_org()));
grant select on public.card_ger_bonus to authenticated;

-- Track only credits created after this migration, so correcting old history
-- never subtracts points that the new system did not award.
create table public.card_ger_event_credits (
  source_type text not null, source_id text not null, player_id uuid not null references public.players on delete cascade,
  metric text not null, credited integer not null default 0 check(credited>=0),
  primary key(source_type,source_id,player_id,metric)
);
alter table public.card_ger_event_credits enable row level security;

create or replace function public.sync_card_ger_credit(source_kind text, source_key text, target uuid, event_metric text, difference integer)
returns void language plpgsql security definer set search_path=public as $$
declare previous_count integer; next_count integer; points numeric;
begin
  if target is null or difference=0 then return; end if;
  points:=case when event_metric='mvp' then 0.25 else 0.10 end;
  insert into public.card_ger_event_credits(source_type,source_id,player_id,metric)
    values(source_kind,source_key,target,event_metric) on conflict do nothing;
  select credited into previous_count from public.card_ger_event_credits
    where source_type=source_kind and source_id=source_key and player_id=target and metric=event_metric for update;
  next_count:=greatest(0,previous_count+difference);
  update public.card_ger_event_credits set credited=next_count
    where source_type=source_kind and source_id=source_key and player_id=target and metric=event_metric;
  insert into public.card_ger_bonus(player_id,bonus) values(target,greatest(0,(next_count-previous_count)*points))
    on conflict(player_id) do update set bonus=greatest(0,public.card_ger_bonus.bonus+(next_count-previous_count)*points);
end $$;

create or replace function public.card_ger_from_stats() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if tg_op='UPDATE' and old.player_id is distinct from new.player_id then
    perform public.sync_card_ger_credit('stats',old.id::text,old.player_id,'goals',-coalesce(old.goals,0));
    perform public.sync_card_ger_credit('stats',old.id::text,old.player_id,'assists',-coalesce(old.assists,0));
    perform public.sync_card_ger_credit('stats',new.id::text,new.player_id,'goals',coalesce(new.goals,0));
    perform public.sync_card_ger_credit('stats',new.id::text,new.player_id,'assists',coalesce(new.assists,0));
  elsif tg_op='INSERT' then
    perform public.sync_card_ger_credit('stats',new.id::text,new.player_id,'goals',coalesce(new.goals,0));
    perform public.sync_card_ger_credit('stats',new.id::text,new.player_id,'assists',coalesce(new.assists,0));
  elsif tg_op='DELETE' then
    perform public.sync_card_ger_credit('stats',old.id::text,old.player_id,'goals',-coalesce(old.goals,0));
    perform public.sync_card_ger_credit('stats',old.id::text,old.player_id,'assists',-coalesce(old.assists,0));
  else
    perform public.sync_card_ger_credit('stats',new.id::text,new.player_id,'goals',coalesce(new.goals,0)-coalesce(old.goals,0));
    perform public.sync_card_ger_credit('stats',new.id::text,new.player_id,'assists',coalesce(new.assists,0)-coalesce(old.assists,0));
  end if;
  return null;
end $$;
create trigger card_ger_from_stats after insert or update of goals,assists,player_id or delete on public.player_match_stats for each row execute function public.card_ger_from_stats();

create or replace function public.card_ger_from_counter() returns trigger language plpgsql security definer set search_path=public as $$
declare old_metric text; new_metric text; old_count integer:=0; new_count integer:=0;
begin
  if tg_op<>'INSERT' then old_metric:=case when old.metric='mvp_count' then 'mvp' when old.metric in ('goals','assists') then old.metric end; old_count:=old.value; end if;
  if tg_op<>'DELETE' then new_metric:=case when new.metric='mvp_count' then 'mvp' when new.metric in ('goals','assists') then new.metric end; new_count:=new.value; end if;
  if tg_op='UPDATE' and old.player_id=new.player_id and old_metric is not distinct from new_metric then
    if new_metric is not null then perform public.sync_card_ger_credit('counter',new.id::text,new.player_id,new_metric,new_count-old_count); end if;
  else
    if old_metric is not null then perform public.sync_card_ger_credit('counter',old.id::text,old.player_id,old_metric,-old_count); end if;
    if new_metric is not null then perform public.sync_card_ger_credit('counter',new.id::text,new.player_id,new_metric,new_count); end if;
  end if;
  return null;
end $$;
create trigger card_ger_from_counter after insert or update of value,metric,player_id or delete on public.ranking_counters for each row execute function public.card_ger_from_counter();

create or replace function public.card_ger_from_match() returns trigger language plpgsql security definer set search_path=public as $$
declare previous uuid; current_winner uuid; match_key text;
begin
  if tg_op<>'INSERT' then match_key:=old.id::text; if old.status='FINISHED' then previous:=old.mvp_player_id; end if; end if;
  if tg_op<>'DELETE' then match_key:=new.id::text; if new.status='FINISHED' then current_winner:=new.mvp_player_id; end if; end if;
  if previous is distinct from current_winner then
    perform public.sync_card_ger_credit('match',match_key,previous,'mvp',-1);
    perform public.sync_card_ger_credit('match',match_key,current_winner,'mvp',1);
  end if;
  return null;
end $$;
create trigger card_ger_from_match after insert or update of mvp_player_id,status or delete on public.matches for each row execute function public.card_ger_from_match();
revoke all on function public.sync_card_ger_credit(text,text,uuid,text,integer),public.card_ger_from_stats(),public.card_ger_from_counter(),public.card_ger_from_match() from public,anon,authenticated;
