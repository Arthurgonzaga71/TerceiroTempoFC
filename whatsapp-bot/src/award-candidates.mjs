export function splitPollCandidates(players,limit=12){
  if(!Number.isInteger(limit)||limit<2)throw Error('Limite inválido para enquete')
  if(players.length<2)return []
  const pages=[]
  for(let index=0;index<players.length;index+=limit)pages.push(players.slice(index,index+limit))
  if(pages.length>1&&pages.at(-1).length===1)pages.at(-1).unshift(pages.at(-2).pop())
  return pages
}

// WhatsApp can expose the same voter as a phone JID and an LID. A poll
// accepts only one choice per canonical voter; keep the last observed one.
export function uniquePollVotes(rows){
  const byVoter=new Map()
  for(const row of rows)byVoter.set(row.whatsapp_voter_id,row)
  return [...byVoter.values()]
}
