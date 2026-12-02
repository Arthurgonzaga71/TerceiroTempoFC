import test from 'node:test'
import assert from 'node:assert/strict'
import {calculatePlayerGer,formatAttendanceSummary,formatCardInfo,formatNextMatch,rankPlayers} from './player-queries.mjs'

test('resume presença usando somente os status registrados',()=>{
 const players=[{id:'a',first_name:'Ana'},{id:'b',first_name:'Beto'},{id:'c',first_name:'Cris'}]
 const attendance=[{player_id:'a',status:'CONFIRMED'},{player_id:'b',status:'DECLINED'}]
 assert.match(formatAttendanceSummary(players,attendance,'RESUMO'),/Confirmados: 1[\s\S]*Ausentes: 1[\s\S]*Pendentes: 1/)
 assert.match(formatAttendanceSummary(players,attendance,'PENDENTES'),/Cris/)
})
test('identifica valores iniciais e apresenta atributos',()=>{
 const info={player:{first_name:'Ana'},ger:65.5,initial:true,values:{pace:65,shooting:65,passing:65,dribbling:65,defending:65,physical:65}}
 assert.match(formatCardInfo(info,'GER'),/65,5/)
 assert.match(formatCardInfo(info,'ATRIBUTOS'),/Ritmo: \*65\*[\s\S]*Valores iniciais/)
})
test('informa quando não há partida',()=>assert.match(formatNextMatch(null),/Não há próxima partida/))
test('ranking mantém empate e soma os ajustes históricos',()=>{
 const players=[{id:'a',first_name:'Ana'},{id:'b',first_name:'Beto'},{id:'c',first_name:'Cris'}]
 const rows=rankPlayers(players,[{id:'a',goals:2},{id:'b',goals:3},{id:'c',goals:1}],[{player_id:'a',metric:'goals',value:1}],'goals')
 assert.deepEqual(rows.map(row=>[row.player.id,row.value,row.rank]),[['a',3,1],['b',3,1],['c',1,3]])
})
test('calcula GER inicial e respeita avaliações inclusive nota zero',()=>{
 const player={card_ger_base:null,base_rating_precise:null,principal_rating:null,rating_event_adjustment:0}
 assert.equal(calculatePlayerGer(player,{rating:0,matches:0},[],0),50)
 assert.equal(calculatePlayerGer(player,{rating:0,matches:0},[{score:0}],0),0)
 assert.equal(calculatePlayerGer(player,{rating:0,matches:0},[{score:6.33},{score:6.34},{score:6.33}],0),63.3)
 assert.equal(calculatePlayerGer({...player,card_ger_base:70},{rating:0,matches:0},[],0.25),70.25)
})
