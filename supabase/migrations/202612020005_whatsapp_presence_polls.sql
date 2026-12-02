-- Keep presence poll message keys and snapshots available after a bot restart.
create table if not exists public.whatsapp_presence_polls (
  organization_id uuid not null references public.organizations on delete cascade,
  match_id uuid not null references public.matches on delete cascade,
  group_jid text not null,
  message_id text not null,
  whatsapp_message jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (organization_id,match_id,group_jid),
  unique (message_id)
);
alter table public.whatsapp_presence_polls enable row level security;
revoke all on public.whatsapp_presence_polls from public,anon,authenticated;
grant select,insert,update,delete on public.whatsapp_presence_polls to service_role;
