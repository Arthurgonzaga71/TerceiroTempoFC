const labels={GOLS:'gols',ASSISTENCIAS:'assistências',PARTIDAS:'partidas',CRAQUE:'prêmios de craque'}
const fields={GOLS:'goals',ASSISTENCIAS:'assists',PARTIDAS:'matches',CRAQUE:'mvp_count'}

export function formatPlayerStats(player, totals, counters, command='ESTATISTICAS', recordedMatches=null) {
  const values={}
  for(const [metric,field] of Object.entries(fields)) {
    const base=Number(totals?.[field]??0)
    const extra=counters.filter(row=>row.metric===field).reduce((sum,row)=>sum+Number(row.value||0),0)
    values[metric]=base+extra
  }
  if(recordedMatches!==null)values.PARTIDAS=recordedMatches+counters.filter(row=>row.metric==='matches').reduce((sum,row)=>sum+Number(row.value||0),0)
  const name=player.nickname||`${player.first_name} ${player.last_name||''}`.trim()
  const needsMatchHistory=values.PARTIDAS===0&&(values.GOLS>0||values.ASSISTENCIAS>0||values.CRAQUE>0)
  if(command==='PARTIDAS'&&needsMatchHistory)return `📅 *${name}*: o histórico de partidas ainda não foi registrado. Peça ao administrador para conferir.`
  if(command!=='ESTATISTICAS')return `📊 *${name}*: ${values[command]} ${labels[command]} no histórico.`
  const matches=needsMatchHistory?'não informado':String(values.PARTIDAS)
  return `📊 *Estatísticas de ${name}*\n\n⚽ Gols: *${values.GOLS}*\n🎯 Assistências: *${values.ASSISTENCIAS}*\n📅 Partidas: *${matches}*\n🏆 Craque: *${values.CRAQUE}*\n\n${needsMatchHistory?'Há números registrados sem histórico de partidas. Peça ao administrador para conferir.':'Totais registrados no aplicativo.'}`
}

export async function readPlayerStats(client,link) {
  const {data:player,error:playerError}=await client.from('players').select('id,first_name,last_name,nickname,active').eq('id',link.player_id).eq('organization_id',link.organization_id).maybeSingle()
  if(playerError)throw playerError
  if(!player)return null
  const [{data:totals,error:totalsError},{data:counters,error:countersError},{data:stats,error:statsError},{data:participants,error:participantsError}]=await Promise.all([
    client.from('player_totals').select('id,goals,assists,matches,mvp_count').eq('id',player.id).maybeSingle(),
    client.from('ranking_counters').select('metric,value').eq('organization_id',link.organization_id).eq('player_id',player.id).in('metric',['goals','assists','matches','mvp_count']),
    client.from('player_match_stats').select('match_id,matches!inner(status,organization_id)').eq('player_id',player.id).eq('matches.organization_id',link.organization_id).eq('matches.status','FINISHED'),
    client.from('match_players').select('match_id,matches!inner(status,organization_id)').eq('player_id',player.id).eq('matches.organization_id',link.organization_id).eq('matches.status','FINISHED')
  ])
  if(totalsError||countersError||statsError||participantsError)throw totalsError||countersError||statsError||participantsError
  if(!totals)return null
  const recordedMatches=new Set([...(stats||[]),...(participants||[])].map(row=>row.match_id)).size
  return {player,totals,counters:counters||[],recordedMatches}
}

export async function getPlayerStats(client,link,command) {
  const data=await readPlayerStats(client,link)
  if(!data)return {ok:false,message:'Seu histórico ainda não está disponível. Peça ao administrador para verificar seu cadastro.'}
  return {ok:true,message:formatPlayerStats(data.player,data.totals,data.counters,command,data.recordedMatches)}
}

export function formatAverages(data){
  if(!data)return 'Seu histórico ainda não está disponível.'
  const extra=metric=>data.counters.filter(row=>row.metric===metric).reduce((sum,row)=>sum+Number(row.value||0),0)
  const matches=data.recordedMatches+extra('matches')
  if(matches<=0)return '📊 Não há partidas suficientes registradas para calcular suas médias.'
  const goals=Number(data.totals.goals||0)+extra('goals'),assists=Number(data.totals.assists||0)+extra('assists')
  return `📊 *Médias de ${data.player.nickname||data.player.first_name}*\n\n⚽ ${(goals/matches).toLocaleString('pt-BR',{maximumFractionDigits:2})} gols por partida\n🎯 ${(assists/matches).toLocaleString('pt-BR',{maximumFractionDigits:2})} assistências por partida\n\nHistórico registrado: ${matches} partidas.`
}
