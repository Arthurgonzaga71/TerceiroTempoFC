const aliases=new Map([
  ['PING','PING'],['PONG','PING'],['VOU','VOU'],['EUVOU','VOU'],['EU VOU','VOU'],['PRESENTE','VOU'],['CONFIRMO','VOU'],['SIM','VOU'],
  ['NAOVOU','NAOVOU'],['NAO VOU','NAOVOU'],['AUSENTE','NAOVOU'],['NAO','NAOVOU'],['COMANDOS','AJUDA'],
  ['LESIONADO','LESIONADO'],['LESIONADA','LESIONADO'],['LESIONEI','LESIONADO'],['LESAO','LESIONADO'],['DOENTE','LESIONADO'],
  ['STATUS','STATUS'],['LISTA','LISTA'],['AJUDA','AJUDA'],['MENU','MENU'],
  ['ESTATISTICAS','ESTATISTICAS'],['ESTATISTICA','ESTATISTICAS'],['MEUS NUMEROS','ESTATISTICAS'],['MEUS DADOS','ESTATISTICAS'],['STATS','ESTATISTICAS'],
  ['GOLS','GOLS'],['MEUS GOLS','GOLS'],['ASSISTENCIAS','ASSISTENCIAS'],['MINHAS ASSISTENCIAS','ASSISTENCIAS'],['PARTIDAS','PARTIDAS'],['MEUS JOGOS','PARTIDAS'],['CRAQUE','CRAQUE'],
  ['PROXIMAPARTIDA','PROXIMAPARTIDA'],['PROXIMA PARTIDA','PROXIMAPARTIDA'],['CONFIRMADOS','CONFIRMADOS'],['RESUMO','RESUMO'],['PENDENTES','PENDENTES'],['AUSENTES','AUSENTES'],['MEUSCONVIDADOS','MEUSCONVIDADOS'],['MEUS CONVIDADOS','MEUSCONVIDADOS'],['GER','GER'],['ATRIBUTOS','ATRIBUTOS'],['PERFIL','PERFIL'],['MENSALIDADE','MENSALIDADE'],['PIX','PIX'],['RANKINGGOLS','RANKINGGOLS'],['RANKINGASSISTENCIAS','RANKINGASSISTENCIAS'],['MINHAPOSICAO','MINHAPOSICAO'],['MINHA POSICAO','MINHAPOSICAO'],['ULTIMOJOGO','ULTIMOJOGO'],['ULTIMO JOGO','ULTIMOJOGO'],['MEDIA','MEDIA']
])

export function parseCommand(input){
  const normalized=String(input||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()
  if(!normalized.startsWith('!'))return null
  const command=normalized.slice(1).trim().replace(/\s+/g,' ')
  if(command.startsWith('CONVIDADO '))return 'CONVIDADO'
  if(command.startsWith('REMOVERCONVIDADO '))return 'REMOVERCONVIDADO'
  return aliases.get(command)||null
}

export function guestNameFromCommand(input){const text=String(input||'').trim().replace(/^!\s*/,'');const match=text.match(/^convidado\s+(.+)$/i);return (match?.[1].trim()||'').replace(/^["“”']|["“”']$/g,'').trim()}
export function guestNameToRemove(input){const text=String(input||'').trim().replace(/^!\s*/,'');const match=text.match(/^removerconvidado\s+(.+)$/i);return (match?.[1].trim()||'').replace(/^["“”']|["“”']$/g,'').trim()}
export function isPrivateOnly(command){return command==='MENSALIDADE'||command==='PIX'}

export function attendanceMessage({status,name,startsAt,changed,unchanged}) {
  const date=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',weekday:'long',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(startsAt))
  const state=status==='CONFIRMED'?'presença confirmada':status==='DECLINED'?'ausência registrada':'lesão ou doença informada'
  const prefix=unchanged?'Sua resposta já estava registrada':changed?'Resposta atualizada':'Resposta registrada'
  return `📋 ${name}, ${prefix}: *${state}* para ${date}.`
}

export function helpMessage(){
  return `⚽ *TERCEIRO TEMPO | COMANDOS*\n\n📋 *Presença*\n*!vou* — confirmar presença\n*!naovou* — informar ausência\n*!lesao* — informar lesão ou doença\n*!status* — consultar sua resposta\n*!proximapartida* — data, horário e local\n\n👥 *Lista e convidados*\n*!lista* — ver a lista\n*!resumo*, *!confirmados*, *!pendentes* ou *!ausentes*\n*!convidado Nome* — adicionar convidado\n*!meusconvidados* — suas indicações\n*!removerconvidado Nome* — remover sua indicação\n\n📊 *Meus números*\n*!estatisticas*, *!gols*, *!assistencias*, *!partidas*, *!craque*\n*!ger*, *!atributos*, *!media*, *!ultimojogo* e *!perfil*\n*!rankinggols*, *!rankingassistencias* e *!minhaposicao*\n\n💵 *No privado*\n*!mensalidade* e *!pix*\n\n🤖 *!ping*, *!ajuda* ou *!menu*\n\nComece cada comando com *!*. A presença conta como jogo quando a partida é encerrada.`
}

export function phoneCandidatesFromJid(jid){
  const digits=String(jid||'').split('@')[0].split(':')[0].replace(/\D/g,'')
  if(digits.length<10)return []
  return [...new Set([digits,digits.startsWith('55')?digits.slice(2):`55${digits}`].filter(value=>value.length>=10))]
}

export function samePhone(left,right){
  const normalize=value=>String(value||'').replace(/\D/g,'').replace(/^55(?=\d{10,11}$)/,'')
  const withoutNinthDigit=value=>value.length===11&&value[2]==='9'?`${value.slice(0,2)}${value.slice(3)}`:value
  const normalizedLeft=normalize(left),normalizedRight=normalize(right)
  return normalizedLeft.length>=10&&(
    normalizedLeft===normalizedRight||
    withoutNinthDigit(normalizedLeft)===withoutNinthDigit(normalizedRight)
  )
}
