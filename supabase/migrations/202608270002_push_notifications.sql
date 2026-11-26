create table if not exists public.push_subscriptions(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.notifications(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  title text not null,
  body text not null,
  url text not null default '/',
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
alter table public.notifications enable row level security;
create policy "own_push_subscriptions" on public.push_subscriptions for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and organization_id=current_org());
create policy "organization_notifications" on public.notifications for select to authenticated using(organization_id=current_org());
grant select,insert,update,delete on public.push_subscriptions to authenticated;
grant select on public.notifications to authenticated;

create or replace function public.save_push_subscription(push_endpoint text,p256dh_key text,auth_key text,user_agent text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare result uuid;
begin
  if auth.uid() is null or current_org() is null then raise exception 'Usuário não identificado'; end if;
  insert into push_subscriptions(organization_id,user_id,endpoint,p256dh,auth,user_agent)
  values(current_org(),auth.uid(),push_endpoint,p256dh_key,auth_key,user_agent)
  on conflict(endpoint) do update set organization_id=current_org(),user_id=auth.uid(),p256dh=p256dh_key,auth=auth_key,user_agent=excluded.user_agent,updated_at=now()
  returning id into result;return result;
end$$;
revoke all on function public.save_push_subscription(text,text,text,text) from public;
grant execute on function public.save_push_subscription(text,text,text,text) to authenticated;
