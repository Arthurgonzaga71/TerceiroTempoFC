-- Guest creation and message deduplication share one database transaction.
create or replace function public.whatsapp_add_guest_once(target_org uuid,target_match uuid,target_player uuid,guest_name text,external_message_id text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare inserted_id uuid; cleaned text:=trim(coalesce(guest_name,''));
begin
  if length(cleaned)<2 or length(cleaned)>100 then raise exception 'Informe um nome de convidado entre 2 e 100 caracteres'; end if;
  if nullif(trim(external_message_id),'') is null then raise exception 'Identificador da mensagem não informado'; end if;
  if not exists(select 1 from public.matches where id=target_match and organization_id=target_org and status='SCHEDULED') then raise exception 'Partida indisponível'; end if;
  if not exists(select 1 from public.players where id=target_player and organization_id=target_org and active) then raise exception 'Jogador indisponível'; end if;
  insert into public.whatsapp_message_log(message_id,organization_id,sender_jid,command,result)
    values(external_message_id,target_org,'whatsapp','CONVIDADO','APPLIED') on conflict(message_id) do nothing;
  if not found then return jsonb_build_object('duplicate',true); end if;
  insert into public.match_guests(match_id,invited_by_player_id,name,confirmed) values(target_match,target_player,cleaned,true) returning id into inserted_id;
  return jsonb_build_object('duplicate',false,'guest_id',inserted_id);
end $$;
revoke all on function public.whatsapp_add_guest_once(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.whatsapp_add_guest_once(uuid,uuid,uuid,text,text) to service_role;

create or replace function public.whatsapp_set_attendance_once(target_org uuid,target_match uuid,target_player uuid,attendance_status text,external_message_id text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare previous text; result_changed boolean;
begin
  if attendance_status not in ('CONFIRMED','DECLINED','INJURED') then raise exception 'Resposta inválida'; end if;
  if nullif(trim(external_message_id),'') is null then raise exception 'Identificador da mensagem não informado'; end if;
  if not exists(select 1 from public.matches where id=target_match and organization_id=target_org and status='SCHEDULED') then raise exception 'Partida indisponível'; end if;
  if not exists(select 1 from public.players where id=target_player and organization_id=target_org and active) then raise exception 'Jogador indisponível'; end if;
  insert into public.whatsapp_message_log(message_id,organization_id,sender_jid,command,result)
    values(external_message_id,target_org,'whatsapp',attendance_status,'APPLIED') on conflict(message_id) do nothing;
  if not found then return jsonb_build_object('duplicate',true); end if;
  perform pg_advisory_xact_lock(hashtextextended(target_match::text||':'||target_player::text,0));
  select status into previous from public.match_attendance where match_id=target_match and player_id=target_player for update;
  result_changed:=previous is distinct from attendance_status;
  if result_changed then
    insert into public.match_attendance(match_id,player_id,status,source,updated_at) values(target_match,target_player,attendance_status,'WHATSAPP',now())
      on conflict(match_id,player_id) do update set status=excluded.status,source=excluded.source,updated_at=excluded.updated_at;
  end if;
  return jsonb_build_object('duplicate',false,'unchanged',not result_changed,'changed',previous is not null and previous<>'PENDING' and result_changed);
end $$;
revoke all on function public.whatsapp_set_attendance_once(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.whatsapp_set_attendance_once(uuid,uuid,uuid,text,text) to service_role;

create or replace function public.whatsapp_remove_guest_once(target_org uuid,target_match uuid,target_player uuid,guest_name text,external_message_id text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare selected_id uuid; selected_name text; matches_count integer;
begin
  if nullif(trim(external_message_id),'') is null then raise exception 'Identificador da mensagem não informado'; end if;
  if not exists(select 1 from public.matches where id=target_match and organization_id=target_org and status='SCHEDULED') then raise exception 'Partida indisponível'; end if;
  if not exists(select 1 from public.players where id=target_player and organization_id=target_org and active) then raise exception 'Jogador indisponível'; end if;
  insert into public.whatsapp_message_log(message_id,organization_id,sender_jid,command,result)
    values(external_message_id,target_org,'whatsapp','REMOVERCONVIDADO','APPLIED') on conflict(message_id) do nothing;
  if not found then return jsonb_build_object('duplicate',true); end if;
  perform pg_advisory_xact_lock(hashtextextended(target_match::text||':'||target_player::text,0));
  select count(*) into matches_count from public.match_guests where match_id=target_match and invited_by_player_id=target_player and lower(trim(name))=lower(trim(guest_name));
  if matches_count=0 then raise exception 'Convidado não encontrado'; end if;
  if matches_count>1 then raise exception 'Há convidados com o mesmo nome; peça ao administrador para conferir'; end if;
  select id,name into selected_id,selected_name from public.match_guests where match_id=target_match and invited_by_player_id=target_player and lower(trim(name))=lower(trim(guest_name)) for update;
  delete from public.match_guests where id=selected_id;
  return jsonb_build_object('duplicate',false,'name',selected_name);
end $$;
revoke all on function public.whatsapp_remove_guest_once(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.whatsapp_remove_guest_once(uuid,uuid,uuid,text,text) to service_role;
