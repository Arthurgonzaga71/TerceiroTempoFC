-- O telefone do jogador identifica automaticamente quem fala com o bot.
create or replace function public.whatsapp_confirm_attendance(sender_jid text, command_input text, external_message_id text)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare linked_player uuid; linked_org uuid; target_match uuid; normalized text:=upper(trim(command_input)); attendance_state text; already_processed boolean; sender_number text:=regexp_replace(split_part(split_part(sender_jid,'@',1),':',1),'\D','','g');
begin
  select exists(select 1 from public.whatsapp_message_log where message_id=external_message_id) into already_processed;
  if already_processed then return jsonb_build_object('ok',true,'duplicate',true); end if;
  select player_id,organization_id into linked_player,linked_org from public.whatsapp_player_links where whatsapp_jid=sender_jid and active limit 1;
  if linked_player is null then
    select p.id,p.organization_id into linked_player,linked_org
    from public.players p
    where p.phone is not null and (
      regexp_replace(p.phone,'\D','','g')=sender_number
      or ('55'||regexp_replace(p.phone,'\D','','g'))=sender_number
    ) limit 1;
    if linked_player is not null then
      insert into public.whatsapp_player_links(organization_id,player_id,whatsapp_jid)
      values(linked_org,linked_player,sender_jid)
      on conflict(organization_id,player_id) do update set whatsapp_jid=excluded.whatsapp_jid,active=true,linked_at=now();
    end if;
  end if;
  if linked_player is null then return jsonb_build_object('ok',false,'message','Seu número não está cadastrado em nenhum jogador. Peça ao administrador para cadastrar seu WhatsApp.'); end if;
  if normalized in('PRESENTE','VOU','CONFIRMO','SIM') then attendance_state:='CONFIRMED';
  elsif normalized in('NAO VOU','NÃO VOU','NAO','NÃO','AUSENTE') then attendance_state:='DECLINED';
  else return jsonb_build_object('ok',false,'message','Use PRESENTE ou NÃO VOU.'); end if;
  select id into target_match from public.matches where organization_id=linked_org and status='SCHEDULED' and starts_at>=now()-interval '4 hours' order by starts_at limit 1;
  if target_match is null then return jsonb_build_object('ok',false,'message','Não há uma próxima partida agendada.'); end if;
  insert into public.match_attendance(match_id,player_id,status,source) values(target_match,linked_player,attendance_state,'WHATSAPP') on conflict(match_id,player_id) do update set status=excluded.status,source='WHATSAPP',updated_at=now();
  insert into public.whatsapp_message_log(message_id,organization_id,sender_jid,command,result) values(external_message_id,linked_org,sender_jid,normalized,'APPLIED');
  return jsonb_build_object('ok',true,'status',attendance_state,'match_id',target_match);
end $$;
revoke all on function public.whatsapp_confirm_attendance(text,text,text) from public;
grant execute on function public.whatsapp_confirm_attendance(text,text,text) to service_role;

-- Cria/atualiza automaticamente o vínculo do bot a partir do telefone cadastrado.
create or replace function public.sync_player_whatsapp_link()
returns trigger language plpgsql security definer set search_path=public as $$
declare digits text; jid text;
begin
  if new.phone is null or trim(new.phone)='' then return new; end if;
  digits:=regexp_replace(new.phone,'\D','','g');
  if length(digits)<10 then return new; end if;
  jid:=(case when left(digits,2)='55' then digits else '55'||digits end)||'@s.whatsapp.net';
  insert into public.whatsapp_player_links(organization_id,player_id,whatsapp_jid)
  values(new.organization_id,new.id,jid)
  on conflict(organization_id,player_id) do update set whatsapp_jid=excluded.whatsapp_jid,active=true,linked_at=now();
  return new;
end $$;
drop trigger if exists players_sync_whatsapp_link on public.players;
create trigger players_sync_whatsapp_link after insert or update of phone on public.players for each row execute function public.sync_player_whatsapp_link();

insert into public.whatsapp_player_links(organization_id,player_id,whatsapp_jid)
select p.organization_id,p.id,(case when left(regexp_replace(p.phone,'\D','','g'),2)='55' then regexp_replace(p.phone,'\D','','g') else '55'||regexp_replace(p.phone,'\D','','g') end)||'@s.whatsapp.net'
from public.players p where p.phone is not null and length(regexp_replace(p.phone,'\D','','g'))>=10
on conflict(organization_id,player_id) do update set whatsapp_jid=excluded.whatsapp_jid,active=true,linked_at=now();
