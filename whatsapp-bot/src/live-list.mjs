// Serialize edits per group and match so concurrent changes cannot overwrite newer data.
export function createLiveLists({client,getSocket,render}) {
  const queues=new Map()
  const keyFor=(org,match,group)=>`${org}:${match}:${group}`
  async function serialize(key,fn) {
    const previous=queues.get(key)||Promise.resolve()
    const current=previous.catch(()=>{}).then(fn)
    queues.set(key,current)
    try{return await current}finally{if(queues.get(key)===current)queues.delete(key)}
  }
  async function find(org,match,group) {
    const {data,error}=await client.from('whatsapp_live_lists').select('message_id,sent_at').eq('organization_id',org).eq('match_id',match).eq('group_jid',group).maybeSingle()
    if(error)throw error
    return data
  }
  async function save(org,match,group,id) {
    const now=new Date().toISOString()
    const {error}=await client.from('whatsapp_live_lists').upsert({organization_id:org,match_id:match,group_jid:group,message_id:id,sent_at:now,updated_at:now},{onConflict:'organization_id,match_id,group_jid'})
    if(error)throw error
  }
  async function sendNew(org,match,group) {
    return serialize(keyFor(org,match,group),async()=>{
      const socket=getSocket();if(!socket)throw Error('WhatsApp desconectado')
      const sent=await socket.sendMessage(group,{text:await render(org,match)})
      if(!sent?.key?.id)throw Error('WhatsApp não retornou o identificador da lista')
      await save(org,match,group,sent.key.id)
      return sent
    })
  }
  async function refresh(org,match,group) {
    return serialize(keyFor(org,match,group),async()=>{
      const socket=getSocket();if(!socket)return false
      const existing=await find(org,match,group);if(!existing)return false
      const text=await render(org,match)
      // WhatsApp permits editing only for a limited time; renew on the next change.
      if(!existing.sent_at||Date.now()-new Date(existing.sent_at).getTime()>=14*60*1000){
        const sent=await socket.sendMessage(group,{text})
        if(!sent?.key?.id)throw Error('WhatsApp não retornou o identificador da lista')
        await save(org,match,group,sent.key.id)
        return true
      }
      // Failed edits are reported for retry; never silently send a duplicate list.
      await socket.sendMessage(group,{text,edit:{remoteJid:group,fromMe:true,id:existing.message_id}})
      return true
    })
  }
  async function refreshMatch(matchId) {
    const {data:match,error}=await client.from('matches').select('id,organization_id,status').eq('id',matchId).maybeSingle()
    if(error)throw error
    if(!match||match.status!=='SCHEDULED')return
    const {data:lists,error:listsError}=await client.from('whatsapp_live_lists').select('group_jid').eq('organization_id',match.organization_id).eq('match_id',match.id)
    if(listsError)throw listsError
    for(const row of lists||[]){
      const {data:group,error:groupError}=await client.from('whatsapp_groups').select('id').eq('organization_id',match.organization_id).eq('group_jid',row.group_jid).eq('active',true).maybeSingle()
      if(groupError)throw groupError
      if(group)await refresh(match.organization_id,match.id,row.group_jid)
    }
  }
  return {sendNew,refresh,refreshMatch}
}
