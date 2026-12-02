export function matchesPlayerSearch(player:{first_name:string;last_name?:string|null;nickname?:string|null},query:string){
  const normalize=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR')
  return normalize(`${player.first_name} ${player.last_name||''} ${player.nickname||''}`).includes(normalize(query.trim()))
}
