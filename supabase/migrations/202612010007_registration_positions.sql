-- Registration happens before login, so expose only the positions belonging
-- to the organization identified by a valid access key.
create or replace function public.registration_positions(access_code text)
returns table(name text) language sql stable security definer set search_path=public,extensions as $$
  select distinct p.name
  from public.positions p
  join public.access_keys k on k.organization_id=p.organization_id
  where k.active and k.code_hash=encode(digest(upper(trim(access_code)),'sha256'),'hex')
  order by p.name
$$;
revoke all on function public.registration_positions(text) from public;
grant execute on function public.registration_positions(text) to anon,authenticated;
