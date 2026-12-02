-- WhatsApp message keys are available only to the bot's service role.
create table if not exists public.whatsapp_live_lists (
  organization_id uuid not null references public.organizations on delete cascade,
  match_id uuid not null references public.matches on delete cascade,
  group_jid text not null,
  message_id text not null,
  sent_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id,match_id,group_jid)
);
alter table public.whatsapp_live_lists enable row level security;
revoke all on public.whatsapp_live_lists from public, anon, authenticated;
grant select,insert,update,delete on public.whatsapp_live_lists to service_role;
alter table public.match_guests replica identity full;
