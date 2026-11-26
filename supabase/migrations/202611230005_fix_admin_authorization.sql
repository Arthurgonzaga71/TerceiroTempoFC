-- Recria a autorização de administrador usando o perfil do usuário autenticado.
create or replace function public.current_org()
returns uuid language sql stable security definer set search_path=public,auth as $$
  select p.organization_id from public.profiles p where p.id=auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path=public,auth as $$
  select exists(
    select 1 from public.profiles p
    where p.id=auth.uid()
      and p.role='ADMIN'::public.app_role
  )
$$;

revoke all on function public.current_org() from public;
revoke all on function public.is_admin() from public;
grant execute on function public.current_org(),public.is_admin() to authenticated;
