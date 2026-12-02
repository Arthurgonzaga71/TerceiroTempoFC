alter table public.players add column if not exists national_team text;
alter table public.players add column if not exists club_name text;

create or replace function public.update_my_sport_profile(national_team_input text, shirt_number_input integer, club_input text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if shirt_number_input is not null and shirt_number_input not between 0 and 999 then
    raise exception 'Número de camisa inválido';
  end if;
  update public.players set national_team=nullif(trim(national_team_input),''),
    shirt_number=shirt_number_input, club_name=nullif(trim(club_input),''), updated_at=now()
  where id=(select player_id from public.profiles where id=auth.uid() and organization_id=public.current_org())
    and organization_id=public.current_org();
  if not found then raise exception 'Perfil de jogador não encontrado'; end if;
end $$;
revoke all on function public.update_my_sport_profile(text,integer,text) from public;
grant execute on function public.update_my_sport_profile(text,integer,text) to authenticated;
