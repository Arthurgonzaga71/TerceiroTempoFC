import test from'node:test'
import assert from'node:assert/strict'
import{attendanceMessage,guestNameToRemove,helpMessage,isPrivateOnly,parseCommand,phoneCandidatesFromJid,samePhone}from'./commands.mjs'

test('aceita comandos com prefixo, acentos e maiúsculas',()=>{
  assert.equal(parseCommand('!Vou'),'VOU')
  assert.equal(parseCommand(' !NÃO VOU '),'NAOVOU')
  assert.equal(parseCommand('!lesionado'),'LESIONADO')
})
test('reconhece as formas de confirmar e informar ausência divulgadas na lista',()=>{
  for(const input of ['!euvou','!eu vou','!vou','!PRESENTE'])assert.equal(parseCommand(input),'VOU')
  for(const input of ['!naovou','!não vou'])assert.equal(parseCommand(input),'NAOVOU')
  for(const input of ['!lesão','!doente'])assert.equal(parseCommand(input),'LESIONADO')
})
test('ignora mensagens que não são comandos suportados',()=>{
  assert.equal(parseCommand('boa noite, pessoal'),null)
  assert.equal(parseCommand('!pagamento'),null)
  for(const input of ['PRESENTE','não vou','vou','menu','ping','convidado João','texto !vou','!'])assert.equal(parseCommand(input),null)
  assert.equal(parseCommand('!convidado João'),'CONVIDADO')
})
test('oferece ajuda em português',()=>assert.match(helpMessage(),/!vou/))
test('aceita o comando de menu',()=>assert.equal(parseCommand('!menu'),'MENU'))
test('identifica os comandos das estatísticas somente com prefixo',()=>{
  for(const [text,command] of [['!estatísticas','ESTATISTICAS'],['!meus gols','GOLS'],['!assistências','ASSISTENCIAS'],['!partidas','PARTIDAS'],['!craque','CRAQUE']])assert.equal(parseCommand(text),command)
  assert.equal(parseCommand('gols'),null)
})
test('reconhece novas consultas sem aceitar texto comum',()=>{
  for(const [input,expected] of [['!  próxima   partida','PROXIMAPARTIDA'],['!resumo','RESUMO'],['!atributos','ATRIBUTOS'],['!mensalidade','MENSALIDADE'],['!comandos','AJUDA']])assert.equal(parseCommand(input),expected)
  assert.equal(parseCommand('mensalidade'),null)
})
test('restringe consultas financeiras ao privado',()=>{assert.equal(isPrivateOnly('PIX'),true);assert.equal(isPrivateOnly('MENSALIDADE'),true);assert.equal(isPrivateOnly('GOLS'),false)})
test('identifica pedido de remoção de convidado',()=>{assert.equal(parseCommand('!removerconvidado João Silva'),'REMOVERCONVIDADO');assert.equal(guestNameToRemove('!removerconvidado “João Silva”'),'João Silva')})
test('descreve atualização e resposta repetida com nome e data da partida',()=>{
  const args={status:'CONFIRMED',name:'Ana',startsAt:'2026-12-07T23:00:00Z'}
  assert.match(attendanceMessage({...args,unchanged:true}),/Ana, Sua resposta já estava registrada/)
  assert.match(attendanceMessage({...args,changed:true}),/Resposta atualizada.*presença confirmada.*07\/12/)
})
test('gera formatos brasileiro e internacional a partir do JID',()=>{
  assert.deepEqual(phoneCandidatesFromJid('5571999999999@s.whatsapp.net'),['5571999999999','71999999999'])
})
test('reconhece telefones brasileiros mesmo formatados',()=>{
  assert.equal(samePhone('(73) 9 9999-9999','5573999999999'),true)
  assert.equal(samePhone('73 99999-9999','5573988888888'),false)
  assert.equal(samePhone('7199717211','5571999717211'),true)
})
