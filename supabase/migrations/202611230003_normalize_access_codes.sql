-- Chaves de acesso não diferenciam letras maiúsculas de minúsculas.
create or replace function public.validate_access_code(access_code text)
returns text language sql stable security definer set search_path=public,extensions as $$
  select role::text from public.access_keys
  where code_hash=encode(digest(upper(trim(access_code)),'sha256'),'hex') and active limit 1
$$;

create or replace function public.claim_access(
  access_code text, full_name_input text, phone_input text default null,
  position_input text default null, avatar_input text default null
) returns public.app_role language plpgsql security definer set search_path=public,extensions as $$
declare k public.access_keys%rowtype; parts text[]; pid uuid;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária'; end if;
  select * into k from public.access_keys where code_hash=encode(digest(upper(trim(access_code)),'sha256'),'hex') and active limit 1;
  if k.id is null then raise exception 'Chave de acesso inválida'; end if;
  if length(trim(full_name_input))<2 then raise exception 'Informe seu nome'; end if;
  parts:=regexp_split_to_array(trim(full_name_input),'\s+');
  select player_id into pid from public.profiles where id=auth.uid();
  if pid is null then
    insert into public.players(organization_id,first_name,last_name,nickname,primary_position,phone,photo_url,email)
    values(k.organization_id,parts[1],case when array_length(parts,1)>1 then array_to_string(parts[2:array_length(parts,1)],' ') else '' end,null,coalesce(nullif(position_input,''),'Não informado'),nullif(phone_input,''),nullif(avatar_input,''),(select email from auth.users where id=auth.uid())) returning id into pid;
  else
    update public.players set first_name=parts[1],last_name=case when array_length(parts,1)>1 then array_to_string(parts[2:array_length(parts,1)],' ') else '' end,primary_position=coalesce(nullif(position_input,''),primary_position),phone=coalesce(nullif(phone_input,''),phone),photo_url=coalesce(nullif(avatar_input,''),photo_url),updated_at=now() where id=pid;
  end if;
  update public.profiles set organization_id=k.organization_id,full_name=trim(full_name_input),role=k.role,player_id=pid,avatar_url=coalesce(nullif(avatar_input,''),avatar_url) where id=auth.uid();
  return k.role;
end$$;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public,extensions as $$
declare k public.access_keys%rowtype; parts text[]; pid uuid; n text; pos text;
begin
  n:=coalesce(new.raw_user_meta_data->>'full_name','');
  pos:=coalesce(new.raw_user_meta_data->>'position','Não informado');
  select * into k from public.access_keys where code_hash=encode(digest(upper(trim(coalesce(new.raw_user_meta_data->>'access_code',''))),'sha256'),'hex') and active limit 1;
  if k.id is null then
    insert into public.profiles(id,full_name) values(new.id,n); return new;
  end if;
  parts:=regexp_split_to_array(trim(n),'\s+');
  insert into public.players(organization_id,first_name,last_name,primary_position,phone,email)
  values(k.organization_id,coalesce(parts[1],''),case when array_length(parts,1)>1 then array_to_string(parts[2:array_length(parts,1)],' ') else '' end,pos,nullif(new.raw_user_meta_data->>'phone',''),new.email) returning id into pid;
  insert into public.profiles(id,organization_id,full_name,role,player_id) values(new.id,k.organization_id,n,k.role,pid);
  return new;
end$$;

revoke all on function public.validate_access_code(text) from public;
grant execute on function public.validate_access_code(text) to anon,authenticated;
revoke all on function public.claim_access(text,text,text,text,text) from public;
grant execute on function public.claim_access(text,text,text,text,text) to authenticated;
