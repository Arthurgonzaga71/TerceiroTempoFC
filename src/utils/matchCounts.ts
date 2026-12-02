export type MatchParticipation = { player_id:string; match_id:string }

// A player may have both a line-up entry and statistics for the same match.
export function countUniqueMatches(...groups:MatchParticipation[][]):Map<string,number> {
  const played=new Map<string,Set<string>>()
  for(const rows of groups)for(const row of rows){
    if(!played.has(row.player_id))played.set(row.player_id,new Set())
    played.get(row.player_id)!.add(row.match_id)
  }
  return new Map([...played].map(([playerId,matches])=>[playerId,matches.size]))
}
