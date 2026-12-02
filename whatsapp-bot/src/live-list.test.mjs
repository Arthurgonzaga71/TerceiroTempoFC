import test from 'node:test'
import assert from 'node:assert/strict'
import { createLiveLists } from './live-list.mjs'

function fakeStore() {
  const rows=new Map()
  return {rows,from(table){
    assert.equal(table,'whatsapp_live_lists')
    const filters={}
    return {select(){return this},eq(k,v){filters[k]=v;return this},async maybeSingle(){return {data:rows.get(`${filters.organization_id}:${filters.match_id}:${filters.group_jid}`)||null,error:null}},async upsert(row){rows.set(`${row.organization_id}:${row.match_id}:${row.group_jid}`,row);return {error:null}}}
  }}
}
test('guarda o identificador da lista e edita a mesma mensagem quando muda',async()=>{
  const client=fakeStore(), sent=[];let version='primeira'
  const lists=createLiveLists({client,getSocket:()=>({async sendMessage(group,message){sent.push({group,message});return {key:{id:'msg-1'}}}}),render:async()=>version})
  await lists.sendNew('org','match','group@g.us')
  version='atualizada';await lists.refresh('org','match','group@g.us')
  assert.equal(sent.length,2)
  assert.equal(sent[1].message.text,'atualizada')
  assert.deepEqual(sent[1].message.edit,{remoteJid:'group@g.us',fromMe:true,id:'msg-1'})
})
test('não envia mensagem quando ainda não existe lista e não duplica após erro de edição',async()=>{
  const client=fakeStore();let sends=0
  const lists=createLiveLists({client,getSocket:()=>({async sendMessage(_group,message){sends++;if(message.edit)throw Error('edit failed');return {key:{id:'msg'}}}}),render:async()=> 'lista'})
  assert.equal(await lists.refresh('org','match','group'),false)
  assert.equal(sends,0)
  await lists.sendNew('org','match','group')
  await assert.rejects(lists.refresh('org','match','group'),/edit failed/)
  assert.equal(sends,2)
})
test('renova a lista expirada apenas na próxima atualização',async()=>{
  const client=fakeStore(),sent=[]
  client.rows.set('org:match:group',{message_id:'antiga',sent_at:'2020-01-01T00:00:00Z'})
  const lists=createLiveLists({client,getSocket:()=>({async sendMessage(group,message){sent.push({group,message});return {key:{id:'nova'}}}}),render:async()=> 'lista atualizada'})
  await lists.refresh('org','match','group')
  assert.equal(sent.length,1)
  assert.equal(sent[0].message.edit,undefined)
  assert.equal(client.rows.get('org:match:group').message_id,'nova')
})
