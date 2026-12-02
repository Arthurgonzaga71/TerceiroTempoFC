import {phoneCandidatesFromJid,samePhone} from './commands.mjs'

export async function resolvePlayerLink(client,senderJids){
  const identities=[...new Set(senderJids.filter(Boolean))]
  for(const senderJid of identities){
    const{data:existing,error:existingError}=await client.from('whatsapp_player_links').select('organization_id,player_id').eq('whatsapp_jid',senderJid).eq('active',true).maybeSingle()
    if(existingError)throw existingError
    if(existing){const{data:player,error:playerError}=await client.from('players').select('id').eq('id',existing.player_id).eq('organization_id',existing.organization_id).eq('active',true).maybeSingle();if(playerError)throw playerError;if(player)return existing}
  }
  const candidates=identities.flatMap(phoneCandidatesFromJid)
  if(!candidates.length)return null
  const{data:players,error}=await client.from('players').select('id,organization_id,phone').eq('active',true).not('phone','is',null)
  if(error)throw error
  const matches=(players||[]).filter(item=>candidates.some(phone=>samePhone(item.phone,phone)))
  if(matches.length!==1)return null
  const player=matches[0]
  const{error:linkError}=await client.from('whatsapp_player_links').upsert({organization_id:player.organization_id,player_id:player.id,whatsapp_jid:identities[0],active:true,linked_at:new Date().toISOString()},{onConflict:'organization_id,player_id'})
  if(linkError)throw linkError
  return {organization_id:player.organization_id,player_id:player.id}
}
