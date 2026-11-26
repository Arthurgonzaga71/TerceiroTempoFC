-- Cartões reduzem automaticamente a nota da partida.
create or replace function public.record_match_stat(target_match uuid, target_player uuid, metric text, amount integer default 1)
returns integer language plpgsql security definer set search_path=public as $$
declare new_value integer; target_column text;
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem registrar estatísticas'; end if;
  if metric not in('goals','assists','saves','penalties_saved','yellow_cards','blue_cards','red_cards','own_goals') then raise exception 'Estatística inválida'; end if;
  if not exists(select 1 from public.matches where id=target_match and organization_id=public.current_org() and status='LIVE') then raise exception 'Inicie a partida antes de registrar estatísticas'; end if;
  if not exists(select 1 from public.players where id=target_player and organization_id=public.current_org()) then raise exception 'Jogador não encontrado'; end if;
  insert into public.player_match_stats(match_id,player_id,rating) values(target_match,target_player,10)
  on conflict(match_id,player_id) do nothing;
  target_column:=metric;
  execute format('update public.player_match_stats set %I=greatest(0,%I+$1) where match_id=$2 and player_id=$3 returning %I',target_column,target_column,target_column) into new_value using amount,target_match,target_player;
  update public.player_match_stats
  set rating=greatest(0,10-(yellow_cards*0.5)-(blue_cards*1.0)-(red_cards*2.0))
  where match_id=target_match and player_id=target_player;
  return new_value;
end $$;
