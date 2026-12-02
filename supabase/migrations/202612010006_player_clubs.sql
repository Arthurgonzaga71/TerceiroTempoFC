alter table public.players add column if not exists club_crest_url text;
create or replace function public.update_my_club(club_input text, crest_input text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if nullif(trim(crest_input),'') is not null and crest_input !~* '^https://' then raise exception 'Informe um endereço HTTPS válido para o escudo'; end if;
  update public.players set club_name=nullif(trim(club_input),''), club_crest_url=nullif(trim(crest_input),''), updated_at=now()
    where id=(select player_id from public.profiles where id=auth.uid() and organization_id=public.current_org()) and organization_id=public.current_org();
  if not found then raise exception 'Perfil de jogador não encontrado'; end if;
end $$;
revoke all on function public.update_my_club(text,text) from public;
grant execute on function public.update_my_club(text,text) to authenticated;
-- The existing signup trigger has already created the linked player when this trigger runs.
create or replace function public.save_signup_club() returns trigger language plpgsql security definer set search_path=public as $$
declare club text:=nullif(trim(new.raw_user_meta_data->>'club_name'),''); crest text:=nullif(trim(new.raw_user_meta_data->>'club_crest_url'),'');
begin
  if crest is not null and crest !~* '^https://' then crest:=null; end if;
  update public.players set club_name=club,club_crest_url=crest where id=(select player_id from public.profiles where id=new.id);
  return new;
end $$;
create trigger z_save_signup_club after insert on auth.users for each row execute function public.save_signup_club();
