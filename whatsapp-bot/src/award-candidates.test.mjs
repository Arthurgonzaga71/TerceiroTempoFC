import test from 'node:test'
import assert from 'node:assert/strict'
import {splitPollCandidates,uniquePollVotes} from './award-candidates.mjs'

test('inclui todos os jogadores em páginas válidas sem duplicar',()=>{
 for(const count of [2,12,13,24,25,36,37]){const players=Array.from({length:count},(_,id)=>({id}));const pages=splitPollCandidates(players);assert.deepEqual(pages.flat().map(p=>p.id),players.map(p=>p.id));assert.ok(pages.every(page=>page.length>=2&&page.length<=12))}
})
test('não cria enquete sem candidatos suficientes',()=>assert.deepEqual(splitPollCandidates([{id:1}]),[]))
test('evita inserir duas vezes o mesmo eleitor após normalizar identidade',()=>{
 const rows=[{whatsapp_voter_id:'player:1',player_id:'a'},{whatsapp_voter_id:'player:1',player_id:'b'},{whatsapp_voter_id:'player:2',player_id:'c'}]
 assert.deepEqual(uniquePollVotes(rows).map(row=>row.player_id),['b','c'])
})
