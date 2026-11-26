create or replace function public.my_monthly_stats()
returns table(matches int,goals int,assists int,mvp_count int,saves int,penalties_saved int,yellow_cards int,blue_cards int,own_goals int)
language sql stable security definer set search_path=public,auth as $$
  select
    count(s.id) filter(where m.status='FINISHED')::int,
    coalesce(sum(s.goals) filter(where m.status='FINISHED'),0)::int,
    coalesce(sum(s.assists) filter(where m.status='FINISHED'),0)::int,
    count(m.id) filter(where m.status='FINISHED' and m.mvp_player_id=p.player_id)::int,
    coalesce(sum(s.saves) filter(where m.status='FINISHED'),0)::int,
    coalesce(sum(s.penalties_saved) filter(where m.status='FINISHED'),0)::int,
    coalesce(sum(s.yellow_cards) filter(where m.status='FINISHED'),0)::int,
    coalesce(sum(s.blue_cards) filter(where m.status='FINISHED'),0)::int,
    coalesce(sum(s.own_goals) filter(where m.status='FINISHED'),0)::int
  from public.profiles p
  left join public.player_match_stats s on s.player_id=p.player_id
  left join public.matches m on m.id=s.match_id and m.starts_at >= date_trunc('month',timezone('America/Bahia',now())) at time zone 'America/Bahia'
  where p.id=auth.uid()
  group by p.player_id
$$;
revoke all on function public.my_monthly_stats() from public;
grant execute on function public.my_monthly_stats() to authenticated;
