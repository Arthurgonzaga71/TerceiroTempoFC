-- WhatsApp polls have a bounded number of options, so an award category may
-- span multiple pages. Existing position polls remain on page 1.
alter table public.weekly_award_polls add column if not exists page integer not null default 1 check (page > 0);
alter table public.weekly_award_polls drop constraint if exists weekly_award_polls_award_id_category_key;
create unique index if not exists weekly_award_polls_award_category_page_key on public.weekly_award_polls(award_id,category,page);

-- Preserve the time of unchanged votes when refreshing a poll snapshot.
create or replace function public.sync_award_poll_votes(target_poll uuid, message_snapshot jsonb, votes jsonb)
returns boolean language plpgsql security definer set search_path=public as $$
declare award_row public.weekly_awards%rowtype; poll_row public.weekly_award_polls%rowtype;
begin
  select a.* into award_row from public.weekly_awards a join public.weekly_award_polls p on p.award_id=a.id where p.id=target_poll for update of a;
  if not found then raise exception 'Enquete não encontrada'; end if;
  if award_row.status='CLOSED' or now() >= coalesce(award_row.closes_at,(award_row.baba_date + 1 + time '08:00') at time zone 'America/Bahia') then return false; end if;
  select * into poll_row from public.weekly_award_polls where id=target_poll;
  if poll_row.status <> 'SENT' then return false; end if;
  update public.weekly_award_polls set whatsapp_message=message_snapshot where id=target_poll;
  delete from public.weekly_award_votes old_vote where old_vote.poll_id=target_poll
    and not exists (select 1 from jsonb_array_elements(votes) v where v->>'whatsapp_voter_id'=old_vote.whatsapp_voter_id);
  insert into public.weekly_award_votes(poll_id,player_id,voter_player_id,whatsapp_voter_id)
    select target_poll,(v->>'player_id')::uuid,nullif(v->>'voter_player_id','')::uuid,v->>'whatsapp_voter_id'
    from jsonb_array_elements(votes) v
    where exists(select 1 from public.weekly_award_options o where o.poll_id=target_poll and o.player_id=(v->>'player_id')::uuid)
    on conflict (poll_id,whatsapp_voter_id) do update set
      voted_at=case when public.weekly_award_votes.player_id is distinct from excluded.player_id then now() else public.weekly_award_votes.voted_at end,
      player_id=excluded.player_id,voter_player_id=excluded.voter_player_id;
  return true;
end $$;
revoke all on function public.sync_award_poll_votes(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.sync_award_poll_votes(uuid,jsonb,jsonb) to service_role;

create or replace function public.close_weekly_award(target_award uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare a public.weekly_awards%rowtype; cat record; winner record; max_votes integer; metric_name text; results jsonb := '[]'::jsonb;
begin
  select * into a from public.weekly_awards where id=target_award for update;
  if not found then raise exception 'Premiação não encontrada'; end if;
  if a.status='CLOSED' then return jsonb_build_object('closed',false,'results','[]'::jsonb); end if;
  if now() < coalesce(a.closes_at,(a.baba_date + 1 + time '08:00') at time zone 'America/Bahia') then raise exception 'Votação ainda está aberta'; end if;
  for cat in select distinct category from public.weekly_award_polls where award_id=a.id and status='SENT' loop
    metric_name := case cat.category when 'MVP' then 'mvp_count' when 'DEFENDER' then 'best_defender' when 'FORWARD' then 'best_forward' when 'MIDFIELDER' then 'best_midfielder' when 'GOALKEEPER' then 'best_goalkeeper' else null end;
    if metric_name is null then continue; end if;
    -- A voter contributes at most once per category, even across poll pages.
    with latest as (
      select distinct on (v.whatsapp_voter_id) v.player_id
      from public.weekly_award_votes v join public.weekly_award_polls p on p.id=v.poll_id
      where p.award_id=a.id and p.category=cat.category and p.status='SENT'
      order by v.whatsapp_voter_id,v.voted_at desc,v.poll_id
    ), counts as (select player_id,count(*)::integer total from latest group by player_id)
    select max(total) into max_votes from counts;
    if coalesce(max_votes,0)=0 then continue; end if;
    for winner in
      with latest as (
        select distinct on (v.whatsapp_voter_id) v.player_id
        from public.weekly_award_votes v join public.weekly_award_polls p on p.id=v.poll_id
        where p.award_id=a.id and p.category=cat.category and p.status='SENT'
        order by v.whatsapp_voter_id,v.voted_at desc,v.poll_id
      ), counts as (select player_id,count(*)::integer votes from latest group by player_id)
      select counts.player_id,pl.first_name,pl.last_name,pl.nickname,counts.votes
      from counts join public.players pl on pl.id=counts.player_id
      where counts.votes=max_votes order by pl.first_name,pl.last_name
    loop
      insert into public.ranking_counters(organization_id,player_id,metric,value)
      values(a.organization_id,winner.player_id,metric_name,1)
      on conflict(organization_id,player_id,metric) do update set value=public.ranking_counters.value+1,updated_at=now();
      results:=results||jsonb_build_array(jsonb_build_object('category',cat.category,'name',coalesce(nullif(winner.nickname,''),trim(winner.first_name||' '||winner.last_name)),'votes',winner.votes));
    end loop;
  end loop;
  update public.weekly_awards set status='CLOSED',tally_results=results where id=a.id;
  return jsonb_build_object('closed',true,'results',results);
end $$;
revoke all on function public.close_weekly_award(uuid) from public,anon,authenticated;
grant execute on function public.close_weekly_award(uuid) to service_role;
