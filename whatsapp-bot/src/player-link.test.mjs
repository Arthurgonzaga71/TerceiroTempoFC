import test from 'node:test'
import assert from 'node:assert/strict'
import {resolvePlayerLink} from './player-link.mjs'

test('não reativa vínculo de jogador inativo',async()=>{
 const writes=[]
 const client={from(table){let query={};return {select(){return this},eq(field,value){query[field]=value;return this},not(){return this},maybeSingle(){return Promise.resolve({data:table==='whatsapp_player_links'?{organization_id:'org',player_id:'inactive'}:null,error:null})},then(resolve,reject){return Promise.resolve({data:table==='players'&&query.active===true?[]:null,error:null}).then(resolve,reject)},upsert(value){writes.push(value);return Promise.resolve({error:null})}}}}
 assert.equal(await resolvePlayerLink(client,['5571999999999@s.whatsapp.net']),null)
 assert.deepEqual(writes,[])
})
