create table if not exists public.whatsapp_list_outbox(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  match_id uuid not null references public.matches on delete cascade,
  group_jid text not null,
  status text not null default 'PENDING' check(status in('PENDING','SENT','FAILED')),
  requested_at timestamptz not null default now(),
  sent_at timestamptz,
  error text
);
alter table public.whatsapp_list_outbox enable row level security;
create policy whatsapp_list_outbox_admin on public.whatsapp_list_outbox for all to authenticated using(public.is_admin() and organization_id=public.current_org()) with check(public.is_admin() and organization_id=public.current_org());
create index if not exists whatsapp_list_outbox_pending_idx on public.whatsapp_list_outbox(status,requested_at);
