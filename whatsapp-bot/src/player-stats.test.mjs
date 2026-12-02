import test from 'node:test'
import assert from 'node:assert/strict'
import {formatAverages,formatPlayerStats,getPlayerStats} from './player-stats.mjs'

test('soma os registros do histórico e contadores e seleciona a estatística solicitada',()=>{
  const player={first_name:'Ana',last_name:'Lima',nickname:null}
  const totals={goals:3,assists:2,matches:4,mvp_count:1}
  const counters=[{metric:'goals',value:2},{metric:'assists',value:1}]
  assert.match(formatPlayerStats(player,totals,counters),/Gols: \*5\*/)
  assert.match(formatPlayerStats(player,totals,counters),/Assistências: \*3\*/)
  assert.match(formatPlayerStats(player,totals,counters,'GOLS'),/Ana Lima.*5 gols/)
})

test('não consulta ou divulga estatísticas se o jogador não pertence à organização',async()=>{
  const calls=[]
  const client={from(table){calls.push(table);return {select(){return this},eq(){return this},async maybeSingle(){return {data:null,error:null}}}}}
  const result=await getPlayerStats(client,{player_id:'outro',organization_id:'org'},'GOLS')
  assert.equal(result.ok,false)
  assert.deepEqual(calls,['players'])
})

test('não apresenta zero partidas como histórico confirmado quando há gols sem participação registrada',()=>{
  const player={first_name:'João',last_name:'Pires'}
  assert.match(formatPlayerStats(player,{goals:4,assists:0,matches:0,mvp_count:0},[],'ESTATISTICAS',0),/Partidas: \*não informado\*/)
  assert.match(formatPlayerStats(player,{goals:4,assists:0,matches:0,mvp_count:0},[],'PARTIDAS',0),/histórico de partidas ainda não foi registrado/)
})

test('conta uma partida encerrada uma única vez mesmo que esteja nos dois registros',async()=>{
  const rows={players:{id:'p',first_name:'Ana',last_name:'Lima'},player_totals:{goals:4,assists:0,matches:0,mvp_count:0},ranking_counters:[{metric:'matches',value:1}],player_match_stats:[{match_id:'jogo1'},{match_id:'jogo2'}],match_players:[{match_id:'jogo1'},{match_id:'jogo3'}]}
  const client={from(table){return {select(){return this},eq(){return this},in(){return Promise.resolve({data:rows[table],error:null})},maybeSingle(){return Promise.resolve({data:rows[table],error:null})},then(resolve,reject){return Promise.resolve({data:rows[table],error:null}).then(resolve,reject)}}}}
  const result=await getPlayerStats(client,{player_id:'p',organization_id:'org'},'ESTATISTICAS')
  assert.match(result.message,/Partidas: \*4\*/)
})
test('média exige partidas e usa os ajustes históricos',()=>{
 const data={player:{first_name:'Ana'},totals:{goals:3,assists:1},counters:[{metric:'matches',value:2},{metric:'goals',value:1}],recordedMatches:2}
 assert.match(formatAverages(data),/1 gols por partida/)
 assert.match(formatAverages({...data,counters:[],recordedMatches:0}),/Não há partidas suficientes/)
})
