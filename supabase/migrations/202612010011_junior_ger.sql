-- Optional explicit card baseline, independent of the underlying match ratings.
alter table public.players add column if not exists card_ger_base numeric(10,2);

-- Apply only if the exact name uniquely identifies one player; do not guess.
do $$
declare target_player uuid; candidate_count integer; existing_bonus numeric;
begin
  select count(*), (array_agg(id))[1] into candidate_count,target_player
  from public.players
  where translate(lower(trim(first_name)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')='junior'
    and translate(lower(trim(last_name)), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc')='queiroz';
  if candidate_count=1 then
    select coalesce((select bonus from public.card_ger_bonus where player_id=target_player),0) into existing_bonus;
    update public.players set card_ger_base=69-existing_bonus where id=target_player;
  else
    raise notice 'GER do Junior Queiroz não alterado: % jogadores encontrados.',candidate_count;
  end if;
end $$;
