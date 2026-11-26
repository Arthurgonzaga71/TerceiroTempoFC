alter table public.weekly_award_polls add column if not exists whatsapp_message jsonb;
alter table public.weekly_award_polls add column if not exists whatsapp_group_jid text;
alter table public.weekly_awards add column if not exists tally_results jsonb;
alter table public.weekly_awards add column if not exists tally_announced_at timestamptz;
alter table public.ranking_counters drop constraint if exists ranking_counters_metric_check;
alter table public.ranking_counters add constraint ranking_counters_metric_check check(metric in(
  'goals','assists','wins','draws','losses','matches','mvp_count',
  'yellow_cards','red_cards','blue_cards','saves','penalties_saved',
  'tackles','interceptions','dribbles','fouls','own_goals',
  'best_defender','best_forward','best_midfielder','best_goalkeeper'
));

-- O bloqueio da premiação impede que votos concorram com seu fechamento.
create or replace function public.sync_award_poll_votes(target_poll uuid, message_snapshot jsonb, votes jsonb)
returns boolean language plpgsql security definer set search_path=public as $$
declare award_row public.weekly_awards%rowtype; poll_row public.weekly_award_polls%rowtype;
begin
  select a.* into award_row from public.weekly_awards a
    join public.weekly_award_polls p on p.award_id=a.id where p.id=target_poll for update of a;
  if not found then raise exception 'Enquete não encontrada'; end if;
  if award_row.status='CLOSED' or now() >= (award_row.baba_date + 1 + time '08:00') at time zone 'America/Bahia' then return false; end if;
  select * into poll_row from public.weekly_award_polls where id=target_poll;
  if poll_row.status <> 'SENT' then return false; end if;
  update public.weekly_award_polls set whatsapp_message=message_snapshot where id=target_poll;
  delete from public.weekly_award_votes where poll_id=target_poll;
  insert into public.weekly_award_votes(poll_id,player_id,voter_player_id,whatsapp_voter_id)
  select target_poll,(v->>'player_id')::uuid,nullif(v->>'voter_player_id','')::uuid,v->>'whatsapp_voter_id'
  from jsonb_array_elements(votes) v
  where exists(select 1 from public.weekly_award_options o where o.poll_id=target_poll and o.player_id=(v->>'player_id')::uuid);
  return true;
end $$;

-- Empates dão uma conquista a cada jogador empatado; reexecuções não alteram o ranking.
create or replace function public.close_weekly_award(target_award uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare a public.weekly_awards%rowtype; p record; winner record; max_votes integer; metric_name text; results jsonb := '[]'::jsonb;
begin
  select * into a from public.weekly_awards where id=target_award for update;
  if not found then raise exception 'Premiação não encontrada'; end if;
  if a.status='CLOSED' then return jsonb_build_object('closed',false,'results','[]'::jsonb); end if;
  if now() < (a.baba_date + 1 + time '08:00') at time zone 'America/Bahia' then raise exception 'Votação ainda está aberta'; end if;
  for p in select * from public.weekly_award_polls where award_id=a.id and status='SENT' loop
    metric_name := case p.category when 'DEFENDER' then 'best_defender' when 'FORWARD' then 'best_forward' when 'MIDFIELDER' then 'best_midfielder' when 'GOALKEEPER' then 'best_goalkeeper' else null end;
    if metric_name is null then continue; end if;
    select max(total) into max_votes from (select count(*)::integer total from public.weekly_award_votes where poll_id=p.id group by player_id) counts;
    if coalesce(max_votes,0)=0 then continue; end if;
    for winner in
      select o.player_id,o.option_label,count(v.whatsapp_voter_id)::integer votes
      from public.weekly_award_options o join public.weekly_award_votes v on v.poll_id=o.poll_id and v.player_id=o.player_id
      where o.poll_id=p.id group by o.player_id,o.option_label having count(v.whatsapp_voter_id)=max_votes order by o.option_label
    loop
      insert into public.ranking_counters(organization_id,player_id,metric,value)
      values(a.organization_id,winner.player_id,metric_name,1)
      on conflict(organization_id,player_id,metric) do update set value=public.ranking_counters.value+1,updated_at=now();
      results := results || jsonb_build_array(jsonb_build_object('category',p.category,'name',winner.option_label,'votes',winner.votes));
    end loop;
  end loop;
  update public.weekly_awards set status='CLOSED',tally_results=results where id=a.id;
  return jsonb_build_object('closed',true,'results',results);
end $$;
revoke all on function public.sync_award_poll_votes(uuid,jsonb,jsonb),public.close_weekly_award(uuid) from public,anon,authenticated;
grant execute on function public.sync_award_poll_votes(uuid,jsonb,jsonb),public.close_weekly_award(uuid) to service_role;
