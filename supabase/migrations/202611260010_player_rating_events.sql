-- A nota inicial de cada jogador é a nota que ele já via antes desta alteração.
-- Apenas eventos novos ou corrigidos após a migração alteram a nota.
alter table public.players add column if not exists rating_event_adjustment numeric(10,2);

update public.players p
set base_rating_precise = greatest(0, least(10,
      case when coalesce(t.matches,0) = 0
        then coalesce(p.base_rating_precise,p.principal_rating,t.rating,0)
        else coalesce(t.rating,0)
      end)),
    rating_event_adjustment = 0
from public.player_totals t
where t.id=p.id and p.rating_event_adjustment is null;

update public.players set rating_event_adjustment=0 where rating_event_adjustment is null;
alter table public.players alter column rating_event_adjustment set default 0;
alter table public.players alter column rating_event_adjustment set not null;

-- Variação na contagem real, inclusive correções feitas com o botão de menos.
create or replace function public.apply_player_rating_event()
returns trigger language plpgsql security definer set search_path=public as $$
declare
  target uuid;
  old_points numeric := 0;
  new_points numeric := 0;
begin
  if tg_table_name = 'ranking_counters' then
    if tg_op <> 'INSERT' then
      old_points := coalesce(old.value,0) * case old.metric when 'goals' then 0.2 when 'yellow_cards' then -0.5 when 'blue_cards' then -1.0 when 'red_cards' then -2.0 else 0 end;
    end if;
    if tg_op <> 'DELETE' then
      new_points := coalesce(new.value,0) * case new.metric when 'goals' then 0.2 when 'yellow_cards' then -0.5 when 'blue_cards' then -1.0 when 'red_cards' then -2.0 else 0 end;
    end if;
  else
    if tg_op <> 'INSERT' then
      old_points := coalesce(old.goals,0)*0.2-coalesce(old.yellow_cards,0)*0.5-coalesce(old.blue_cards,0)-coalesce(old.red_cards,0)*2;
    end if;
    if tg_op <> 'DELETE' then
      new_points := coalesce(new.goals,0)*0.2-coalesce(new.yellow_cards,0)*0.5-coalesce(new.blue_cards,0)-coalesce(new.red_cards,0)*2;
    end if;
  end if;
  target := case when tg_op='DELETE' then old.player_id else new.player_id end;
  if old_points <> new_points then
    update public.players set rating_event_adjustment=rating_event_adjustment+(new_points-old_points)
    where id=target;
  end if;
  return null;
end $$;

drop trigger if exists player_rating_from_counters on public.ranking_counters;
create trigger player_rating_from_counters after insert or update or delete on public.ranking_counters
for each row execute function public.apply_player_rating_event();
drop trigger if exists player_rating_from_match_stats on public.player_match_stats;
create trigger player_rating_from_match_stats after insert or update or delete on public.player_match_stats
for each row execute function public.apply_player_rating_event();
revoke all on function public.apply_player_rating_event() from public,anon,authenticated;
