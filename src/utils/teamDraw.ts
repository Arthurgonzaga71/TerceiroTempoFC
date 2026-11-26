import type{Player}from'@/types'
export interface DrawTeam{name:string;color:string;players:Player[];score:number}
const colors=['#3ed478','#f2c94c','#5b9cff','#ff6b6b']
export function balanceTeams(players:Player[],count:number):DrawTeam[]{
  const teams=Array.from({length:count},(_,i)=>({name:`Time ${String.fromCharCode(65+i)}`,color:colors[i],players:[] as Player[],score:0}))
  const ordered=[...players].sort((a,b)=>{const ag=a.primary_position.toLowerCase().includes('goleiro')?1:0;const bg=b.primary_position.toLowerCase().includes('goleiro')?1:0;return bg-ag||b.rating-a.rating})
  for(const player of ordered){
    const goalkeeper=player.primary_position.toLowerCase().includes('goleiro')
    const candidates=goalkeeper?teams.filter(t=>!t.players.some(p=>p.primary_position.toLowerCase().includes('goleiro'))):teams
    const pool=candidates.length?candidates:teams
    pool.sort((a,b)=>a.players.length-b.players.length||a.score-b.score)
    const team=pool[0];team.players.push(player);team.score+=Number.isFinite(player.rating)?player.rating:5
  }
  return teams
}
