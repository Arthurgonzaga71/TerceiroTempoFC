-- Sincroniza os recursos já existentes no banco de produção com instalações novas.
-- É idempotente: pode ser executada sem alterar dados que já existem.

alter table public.players
  add column if not exists principal_rating numeric check(principal_rating between 0 and 10),
  add column if not exists initial_rating numeric check(initial_rating between 0 and 10),
  add column if not exists initial_rating_count integer not null default 0 check(initial_rating_count >= 0);

do $$
begin
  if not exists(select 1 from pg_constraint where conrelid='public.push_subscriptions'::regclass and conname='push_subscriptions_endpoint_length') then
    alter table public.push_subscriptions add constraint push_subscriptions_endpoint_length check(length(endpoint) between 16 and 4096) not valid;
  end if;
  if not exists(select 1 from pg_constraint where conrelid='public.push_subscriptions'::regclass and conname='push_subscriptions_p256dh_length') then
    alter table public.push_subscriptions add constraint push_subscriptions_p256dh_length check(length(p256dh) between 16 and 512) not valid;
  end if;
  if not exists(select 1 from pg_constraint where conrelid='public.push_subscriptions'::regclass and conname='push_subscriptions_auth_length') then
    alter table public.push_subscriptions add constraint push_subscriptions_auth_length check(length(auth) between 8 and 512) not valid;
  end if;
end $$;

create table if not exists public.notification_reads(
  notification_id uuid not null references public.notifications on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  read_at timestamptz not null default now(),
  primary key(notification_id,user_id)
);

create table if not exists public.notification_outbox(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  notification_id uuid not null references public.notifications on delete cascade,
  subscription_id uuid not null references public.push_subscriptions on delete cascade,
  status text not null default 'PENDING' check(status in('PENDING','PROCESSING','SENT','FAILED','DEAD')),
  attempts smallint not null default 0 check(attempts between 0 and 10),
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  processed_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

create table if not exists public.user_devices(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  device_id uuid not null,
  device_name text not null check(length(device_name) between 1 and 100),
  user_agent text check(user_agent is null or length(user_agent) <= 1024),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  access_count integer not null default 1 check(access_count > 0),
  active boolean not null default true,
  unique(user_id,device_id)
);

create table if not exists public.weekly_awards(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  baba_date date not null,
  status text not null default 'PREPARING' check(status in('PREPARING','SENT','PARTIAL','FAILED','CLOSED')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique(organization_id,baba_date)
);

create table if not exists public.weekly_award_polls(
  id uuid primary key default gen_random_uuid(),
  award_id uuid not null references public.weekly_awards on delete cascade,
  category text not null check(category in('MVP','GOALKEEPER','DEFENDER','MIDFIELDER','FORWARD')),
  question text not null,
  evolution_message_id text,
  status text not null default 'PENDING' check(status in('PENDING','SENT','FAILED')),
  error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique(award_id,category)
);

create table if not exists public.weekly_award_options(
  poll_id uuid not null references public.weekly_award_polls on delete cascade,
  player_id uuid not null references public.players on delete cascade,
  option_label text not null,
  option_order smallint not null check(option_order between 1 and 12),
  primary key(poll_id,player_id),
  unique(poll_id,option_order)
);

create table if not exists public.weekly_award_votes(
  poll_id uuid not null references public.weekly_award_polls on delete cascade,
  player_id uuid not null references public.players on delete cascade,
  voter_player_id uuid references public.players on delete set null,
  whatsapp_voter_id text not null,
  voted_at timestamptz not null default now(),
  primary key(poll_id,whatsapp_voter_id)
);

alter table public.notification_reads enable row level security;
alter table public.notification_outbox enable row level security;
alter table public.user_devices enable row level security;
alter table public.weekly_awards enable row level security;
alter table public.weekly_award_polls enable row level security;
alter table public.weekly_award_options enable row level security;
alter table public.weekly_award_votes enable row level security;

drop policy if exists notification_reads_own on public.notification_reads;
create policy notification_reads_own on public.notification_reads for all to authenticated
using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists user_devices_own on public.user_devices;
create policy user_devices_own on public.user_devices for all to authenticated
using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists weekly_awards_read on public.weekly_awards;
create policy weekly_awards_read on public.weekly_awards for select to authenticated
using(organization_id=public.current_org());
drop policy if exists weekly_polls_read on public.weekly_award_polls;
create policy weekly_polls_read on public.weekly_award_polls for select to authenticated
using(exists(select 1 from public.weekly_awards a where a.id=award_id and a.organization_id=public.current_org()));
drop policy if exists weekly_options_read on public.weekly_award_options;
create policy weekly_options_read on public.weekly_award_options for select to authenticated
using(exists(select 1 from public.weekly_award_polls p join public.weekly_awards a on a.id=p.award_id where p.id=poll_id and a.organization_id=public.current_org()));

-- Nome específico do aplicativo para não sobrescrever a rotina já existente no banco.
create or replace function public.record_rankball_device(device_uuid uuid, device_label text, agent text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare result uuid;
begin
  if auth.uid() is null then raise exception 'Autenticação necessária'; end if;
  if length(trim(device_label)) not between 1 and 100 then raise exception 'Nome do dispositivo inválido'; end if;
  update public.user_devices
  set device_name=trim(device_label),user_agent=left(agent,1024),last_seen_at=now(),access_count=access_count+1,active=true
  where user_id=auth.uid() and device_id=device_uuid
  returning id into result;
  if result is null then
    insert into public.user_devices(user_id,device_id,device_name,user_agent)
    values(auth.uid(),device_uuid,trim(device_label),left(agent,1024)) returning id into result;
  end if;
  return result;
end $$;
revoke all on function public.record_rankball_device(uuid,text,text) from public;
grant execute on function public.record_rankball_device(uuid,text,text) to authenticated;

create index if not exists notification_reads_user_idx on public.notification_reads(user_id,read_at desc);
create index if not exists user_devices_user_idx on public.user_devices(user_id,last_seen_at desc);
create index if not exists notification_outbox_pending_idx on public.notification_outbox(status,next_attempt_at);
create index if not exists weekly_awards_org_date_idx on public.weekly_awards(organization_id,baba_date desc);
