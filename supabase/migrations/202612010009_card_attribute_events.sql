-- Only new changes produce adjustments; existing history is not replayed.
create or replace function public.adjust_card_attributes(target uuid, delta integer)
returns void language plpgsql security definer set search_path=public as $$
begin
  if target is null or delta=0 then return; end if;
  insert into public.player_card_attributes(player_id) values(target) on conflict(player_id) do nothing;
  update public.player_card_attributes set
    pace=greatest(0,least(99,raw_pace+delta)), shooting=greatest(0,least(99,raw_shooting+delta)),
    passing=greatest(0,least(99,raw_passing+delta)), dribbling=greatest(0,least(99,raw_dribbling+delta)),
    defending=greatest(0,least(99,raw_defending+delta)), physical=greatest(0,least(99,raw_physical+delta)),
    raw_pace=raw_pace+delta,raw_shooting=raw_shooting+delta,raw_passing=raw_passing+delta,
    raw_dribbling=raw_dribbling+delta,raw_defending=raw_defending+delta,raw_physical=raw_physical+delta,
    updated_at=now(), updated_by=auth.uid()
  where player_id=target;
end $$;
revoke all on function public.adjust_card_attributes(uuid,integer) from public,anon,authenticated;

create or replace function public.card_attributes_from_stats()
returns trigger language plpgsql security definer set search_path=public as $$
declare old_total integer:=0; new_total integer:=0;
begin
  if tg_op<>'INSERT' then old_total:=coalesce(old.goals,0)+coalesce(old.assists,0); end if;
  if tg_op<>'DELETE' then new_total:=coalesce(new.goals,0)+coalesce(new.assists,0); end if;
  if tg_op='UPDATE' and old.player_id<>new.player_id then
    perform public.adjust_card_attributes(old.player_id,-old_total);
    perform public.adjust_card_attributes(new.player_id,new_total);
  else
    perform public.adjust_card_attributes(case when tg_op='DELETE' then old.player_id else new.player_id end,new_total-old_total);
  end if;
  return null;
end $$;
create trigger card_attributes_from_stats after insert or update of goals,assists,player_id or delete on public.player_match_stats
for each row execute function public.card_attributes_from_stats();

create or replace function public.card_attributes_from_counters()
returns trigger language plpgsql security definer set search_path=public as $$
declare old_total integer:=0; new_total integer:=0;
begin
  if tg_op<>'INSERT' and old.metric in ('goals','assists','mvp_count') then old_total:=old.value; end if;
  if tg_op<>'DELETE' and new.metric in ('goals','assists','mvp_count') then new_total:=new.value; end if;
  if tg_op='UPDATE' and old.player_id<>new.player_id then
    perform public.adjust_card_attributes(old.player_id,-old_total);
    perform public.adjust_card_attributes(new.player_id,new_total);
  else
    perform public.adjust_card_attributes(case when tg_op='DELETE' then old.player_id else new.player_id end,new_total-old_total);
  end if;
  return null;
end $$;
create trigger card_attributes_from_counters after insert or update of value,metric,player_id or delete on public.ranking_counters
for each row execute function public.card_attributes_from_counters();

create or replace function public.card_attributes_from_match_mvp()
returns trigger language plpgsql security definer set search_path=public as $$
declare previous uuid; current_winner uuid;
begin
  if tg_op<>'INSERT' and old.status='FINISHED' then previous:=old.mvp_player_id; end if;
  if tg_op<>'DELETE' and new.status='FINISHED' then current_winner:=new.mvp_player_id; end if;
  if previous is distinct from current_winner then
    perform public.adjust_card_attributes(previous,-1);
    perform public.adjust_card_attributes(current_winner,1);
  end if;
  return null;
end $$;
create trigger card_attributes_from_match_mvp after insert or update of mvp_player_id,status or delete on public.matches
for each row execute function public.card_attributes_from_match_mvp();
revoke all on function public.card_attributes_from_stats(),public.card_attributes_from_counters(),public.card_attributes_from_match_mvp() from public,anon,authenticated;
