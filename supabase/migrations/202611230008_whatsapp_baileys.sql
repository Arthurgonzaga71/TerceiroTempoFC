-- Vínculos seguros entre jogadores, grupo do Baba e identidades do WhatsApp.
create table if not exists public.whatsapp_player_links(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  player_id uuid not null references public.players on delete cascade,
  whatsapp_jid text not null unique,
  active boolean not null default true,
  linked_at timestamptz not null default now(),
  unique(organization_id,player_id)
);
create table if not exists public.whatsapp_groups(
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations on delete cascade,
  group_jid text not null unique,
  name text not null default 'Grupo do Baba',
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.whatsapp_message_log(
  id uuid primary key default gen_random_uuid(),
  message_id text not null unique,
  organization_id uuid not null references public.organizations on delete cascade,
  sender_jid text not null,
  command text,
  result text not null,
  created_at timestamptz not null default now()
);
create index if not exists whatsapp_links_player_idx on public.whatsapp_player_links(player_id) where active;
create index if not exists whatsapp_log_org_idx on public.whatsapp_message_log(organization_id,created_at desc);

alter table public.whatsapp_player_links enable row level security;
alter table public.whatsapp_groups enable row level security;
alter table public.whatsapp_message_log enable row level security;
drop policy if exists whatsapp_links_admin on public.whatsapp_player_links;
create policy whatsapp_links_admin on public.whatsapp_player_links for all to authenticated using(public.is_admin() and organization_id=public.current_org()) with check(public.is_admin() and organization_id=public.current_org());
drop policy if exists whatsapp_groups_admin on public.whatsapp_groups;
create policy whatsapp_groups_admin on public.whatsapp_groups for all to authenticated using(public.is_admin() and organization_id=public.current_org()) with check(public.is_admin() and organization_id=public.current_org());
drop policy if exists whatsapp_log_admin on public.whatsapp_message_log;
create policy whatsapp_log_admin on public.whatsapp_message_log for select to authenticated using(public.is_admin() and organization_id=public.current_org());

create or replace function public.link_player_whatsapp(target_player uuid, target_jid text)
returns uuid language plpgsql security definer set search_path=public,auth as $$
declare result uuid;
begin
  if not public.is_admin() then raise exception 'Apenas administradores podem vincular WhatsApp'; end if;
  if target_jid !~ '^[0-9]+@s\.whatsapp\.net$' then raise exception 'JID do WhatsApp inválido'; end if;
  if not exists(select 1 from public.players where id=target_player and organization_id=public.current_org()) then raise exception 'Jogador não encontrado'; end if;
  insert into public.whatsapp_player_links(organization_id,player_id,whatsapp_jid)
  values(public.current_org(),target_player,target_jid)
  on conflict(organization_id,player_id) do update set whatsapp_jid=excluded.whatsapp_jid,active=true,linked_at=now()
  returning id into result;
  return result;
end $$;

create or replace function public.whatsapp_confirm_attendance(sender_jid text, command_input text, external_message_id text)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare linked_player uuid; linked_org uuid; target_match uuid; normalized text:=upper(trim(command_input)); attendance_state text; already_processed boolean;
begin
  select exists(select 1 from public.whatsapp_message_log where message_id=external_message_id) into already_processed;
  if already_processed then return jsonb_build_object('ok',true,'duplicate',true); end if;
  select player_id,organization_id into linked_player,linked_org from public.whatsapp_player_links where whatsapp_jid=sender_jid and active limit 1;
  if linked_player is null then return jsonb_build_object('ok',false,'message','Número não vinculado a um jogador.'); end if;
  if normalized in('PRESENTE','VOU','CONFIRMO','SIM') then attendance_state:='CONFIRMED';
  elsif normalized in('NAO VOU','NÃO VOU','NAO','NÃO','AUSENTE') then attendance_state:='DECLINED';
  else return jsonb_build_object('ok',false,'message','Use PRESENTE ou NÃO VOU.'); end if;
  select id into target_match from public.matches where organization_id=linked_org and status='SCHEDULED' and starts_at>=now()-interval '4 hours' order by starts_at limit 1;
  if target_match is null then return jsonb_build_object('ok',false,'message','Não há uma próxima partida agendada.'); end if;
  insert into public.match_attendance(match_id,player_id,status,source) values(target_match,linked_player,attendance_state,'WHATSAPP')
  on conflict(match_id,player_id) do update set status=excluded.status,source='WHATSAPP',updated_at=now();
  insert into public.whatsapp_message_log(message_id,organization_id,sender_jid,command,result) values(external_message_id,linked_org,sender_jid,normalized,'APPLIED');
  return jsonb_build_object('ok',true,'status',attendance_state,'match_id',target_match);
end $$;

revoke all on function public.link_player_whatsapp(uuid,text),public.whatsapp_confirm_attendance(text,text,text) from public;
grant execute on function public.link_player_whatsapp(uuid,text) to authenticated;
grant execute on function public.whatsapp_confirm_attendance(text,text,text) to service_role;

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='match_attendance') then alter publication supabase_realtime add table public.match_attendance; end if;
end $$;
