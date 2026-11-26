-- Comandos de presença do bot. A migração preserva os registros existentes.
alter table public.match_attendance drop constraint if exists match_attendance_status_check;
alter table public.match_attendance add constraint match_attendance_status_check
  check(status in('PENDING','CONFIRMED','DECLINED','INJURED'));

create or replace function public.whatsapp_update_attendance(sender_jid text, attendance_input text, external_message_id text)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare
  linked_player uuid; linked_org uuid; target_match record; target_status text:=upper(trim(attendance_input));
  sender_number text:=regexp_replace(split_part(split_part(sender_jid,'@',1),':',1),'\D','','g');
begin
  if external_message_id is null or length(trim(external_message_id))=0 then
    raise exception 'Identificador da mensagem ausente';
  end if;
  if exists(select 1 from public.whatsapp_message_log where message_id=external_message_id) then
    return jsonb_build_object('ok',true,'duplicate',true);
  end if;
  if target_status not in('CONFIRMED','DECLINED','INJURED') then
    return jsonb_build_object('ok',false,'message','Comando de presença inválido.');
  end if;
  select player_id,organization_id into linked_player,linked_org
  from public.whatsapp_player_links where whatsapp_jid=sender_jid and active limit 1;
  if linked_player is null then
    select id,organization_id into linked_player,linked_org from public.players
    where phone is not null and (regexp_replace(phone,'\D','','g')=sender_number or '55'||regexp_replace(phone,'\D','','g')=sender_number)
    limit 1;
    if linked_player is not null then
      insert into public.whatsapp_player_links(organization_id,player_id,whatsapp_jid) values(linked_org,linked_player,sender_jid)
      on conflict(organization_id,player_id) do update set whatsapp_jid=excluded.whatsapp_jid,active=true,linked_at=now();
    end if;
  end if;
  if linked_player is null then return jsonb_build_object('ok',false,'message','Seu número não está vinculado a um jogador.'); end if;
  select id,starts_at into target_match from public.matches
  where organization_id=linked_org and status='SCHEDULED' and starts_at>=now()-interval '4 hours' order by starts_at limit 1;
  if target_match.id is null then return jsonb_build_object('ok',false,'message','Não há uma próxima partida agendada.'); end if;
  insert into public.match_attendance(match_id,player_id,status,source) values(target_match.id,linked_player,target_status,'WHATSAPP')
  on conflict(match_id,player_id) do update set status=excluded.status,source='WHATSAPP',updated_at=now();
  insert into public.whatsapp_message_log(message_id,organization_id,sender_jid,command,result)
  values(external_message_id,linked_org,sender_jid,target_status,'APPLIED');
  return jsonb_build_object('ok',true,'status',target_status,'starts_at',target_match.starts_at);
end $$;

create or replace function public.whatsapp_attendance_status(sender_jid text)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare linked_player uuid; linked_org uuid; target_match record; current_status text;
begin
  select player_id,organization_id into linked_player,linked_org from public.whatsapp_player_links where whatsapp_jid=sender_jid and active limit 1;
  if linked_player is null then return jsonb_build_object('ok',false,'message','Seu número não está vinculado a um jogador.'); end if;
  select id,starts_at into target_match from public.matches where organization_id=linked_org and status='SCHEDULED' and starts_at>=now()-interval '4 hours' order by starts_at limit 1;
  if target_match.id is null then return jsonb_build_object('ok',false,'message','Não há uma próxima partida agendada.'); end if;
  select status into current_status from public.match_attendance where match_id=target_match.id and player_id=linked_player;
  return jsonb_build_object('ok',true,'status',coalesce(current_status,'PENDING'),'starts_at',target_match.starts_at);
end $$;

revoke all on function public.whatsapp_update_attendance(text,text,text),public.whatsapp_attendance_status(text) from public;
grant execute on function public.whatsapp_update_attendance(text,text,text),public.whatsapp_attendance_status(text) to service_role;
