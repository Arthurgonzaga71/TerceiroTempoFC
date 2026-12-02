-- New match statistics no longer change player ratings; existing rating history is preserved.
drop trigger if exists player_rating_from_counters on public.ranking_counters;
drop trigger if exists player_rating_from_match_stats on public.player_match_stats;

create table public.evaluation_rounds (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations,
  match_id uuid not null references public.matches, closes_at timestamptz not null,
  allow_edit boolean not null default false, created_by uuid not null references auth.users,
  created_at timestamptz not null default now(), unique(organization_id,match_id)
);
create table public.player_evaluations (
  id uuid primary key default gen_random_uuid(), round_id uuid not null references public.evaluation_rounds,
  evaluator_id uuid not null references public.players, player_id uuid not null references public.players,
  score numeric(4,2) not null check(score between 0 and 10), created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(), unique(round_id,evaluator_id,player_id), check(evaluator_id<>player_id)
);
alter table public.evaluation_rounds enable row level security;
alter table public.player_evaluations enable row level security;
create policy evaluation_rounds_read on public.evaluation_rounds for select to authenticated using(organization_id=public.current_org());
create policy evaluations_own_read on public.player_evaluations for select to authenticated using (
  exists(select 1 from public.profiles p where p.id=auth.uid() and p.player_id=evaluator_id and p.organization_id=public.current_org())
  or (public.is_admin() and exists(select 1 from public.evaluation_rounds r where r.id=round_id and r.organization_id=public.current_org()))
);
grant select on public.evaluation_rounds, public.player_evaluations to authenticated;

create or replace function public.open_evaluation_round(target_match uuid, deadline timestamptz, edits_allowed boolean)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem abrir avaliações'; end if;
  if deadline <= now() then raise exception 'O prazo deve estar no futuro'; end if;
  if not exists(select 1 from public.matches where id=target_match and organization_id=public.current_org()) then raise exception 'Partida não encontrada'; end if;
  insert into public.evaluation_rounds(organization_id,match_id,closes_at,allow_edit,created_by)
    values(public.current_org(),target_match,deadline,edits_allowed,auth.uid());
end $$;
create or replace function public.submit_player_evaluation(target_round uuid, target_player uuid, score_input numeric)
returns void language plpgsql security definer set search_path=public as $$
declare voter uuid; round_row public.evaluation_rounds%rowtype;
begin
  select p.player_id into voter from public.profiles p join public.players pl on pl.id=p.player_id and pl.active and pl.organization_id=p.organization_id
    where p.id=auth.uid() and p.organization_id=public.current_org();
  if voter is null then raise exception 'Somente mensalistas ativos podem avaliar'; end if;
  select * into round_row from public.evaluation_rounds where id=target_round and organization_id=public.current_org();
  if not found or round_row.closes_at <= now() then raise exception 'Avaliação encerrada ou indisponível'; end if;
  if target_player=voter or not exists(select 1 from public.players where id=target_player and active and organization_id=public.current_org()) then raise exception 'Jogador não elegível'; end if;
  if score_input is null or score_input<0 or score_input>10 or score_input<>round(score_input,2) then raise exception 'Informe uma nota de 0 a 10 com até duas casas decimais'; end if;
  if not round_row.allow_edit and exists(select 1 from public.player_evaluations where round_id=target_round and evaluator_id=voter and player_id=target_player) then raise exception 'Esta avaliação já foi enviada'; end if;
  insert into public.player_evaluations(round_id,evaluator_id,player_id,score) values(target_round,voter,target_player,score_input)
    on conflict(round_id,evaluator_id,player_id) do update set score=excluded.score, updated_at=now() where round_row.allow_edit;
  if not found then raise exception 'Esta avaliação já foi enviada'; end if;
end $$;
create or replace function public.player_evaluation_averages()
returns table(player_id uuid, average_score numeric, votes bigint) language sql stable security definer set search_path=public as $$
  select e.player_id,round(avg(e.score),2),count(*) from public.player_evaluations e
  join public.evaluation_rounds r on r.id=e.round_id where r.organization_id=public.current_org() group by e.player_id
$$;
revoke all on function public.open_evaluation_round(uuid,timestamptz,boolean), public.submit_player_evaluation(uuid,uuid,numeric), public.player_evaluation_averages() from public;
grant execute on function public.open_evaluation_round(uuid,timestamptz,boolean), public.submit_player_evaluation(uuid,uuid,numeric), public.player_evaluation_averages() to authenticated;
