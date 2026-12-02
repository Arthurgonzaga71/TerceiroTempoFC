import { useState } from 'react'
import { ArrowLeftRight, ArrowRight, Search, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePlayers } from '@/hooks/useData'
import { useCardAttributes } from '@/hooks/useCardAttributes'
import { Avatar, Loading, PageTitle, Setup } from '@/components/ui'
import { isConfigured } from '@/lib/supabase'
import { matchesPlayerSearch } from '@/utils/playerSearch'
import { initialCardAttributes } from '@/utils/cardAttributes'
import type { CardAttributes, Player } from '@/types'

const name=(p:Player)=>`${p.first_name} ${p.last_name}`.trim()
const ger=(p:Player)=>p.card_ger??(p.has_rating?Math.max(0,Math.min(99,p.rating*10)):50)
const stat=(player:Player,key:'matches'|'goals'|'assists'|'mvp_count')=>{const value=player[key];return value==null||!Number.isFinite(Number(value))||(Number(value)===0&&!player.matches)?null:Number(value)}
const number=(n:number|null)=>n==null?'Não informado':n.toLocaleString('pt-BR',{maximumFractionDigits:2})
const attributeFields=[['Ritmo','pace'],['Chute','shooting'],['Passe','passing'],['Drible','dribbling'],['Defesa','defending'],['Físico','physical']] as const

export default function Compare(){
 const playersQuery=usePlayers(),attributesQuery=useCardAttributes(),data=playersQuery.data||[]
 const [a,setA]=useState(''),[b,setB]=useState('')
 const p1=data.find(p=>p.id===a),p2=data.find(p=>p.id===b)
 const getAttributes=(p:Player):{values:CardAttributes|undefined;initial:boolean}=>{if(attributesQuery.isLoading||attributesQuery.isError)return {values:undefined,initial:false};const saved=attributesQuery.data?.find(row=>row.player_id===p.id);return {values:saved||initialCardAttributes(p),initial:!saved}}
 const attr1=p1?getAttributes(p1):null,attr2=p2?getAttributes(p2):null
 return <><PageTitle eyebrow="Lado a lado" title="Comparar jogadores"/>{!isConfigured?<Setup/>:playersQuery.isLoading?<Loading/>:playersQuery.isError?<div className="panel p-5 text-red-300">Não foi possível carregar os jogadores. <button className="underline" onClick={()=>void playersQuery.refetch()}>Tentar novamente</button></div>:<>
  <p className="-mt-4 mb-5 text-sm leading-6 text-white/65">Escolha dois jogadores para comparar os números registrados e as habilidades atuais.</p>
  <div className="grid grid-cols-2 gap-3"><Picker label="Primeiro jogador" value={a} other={b} onChange={setA} data={data}/><Picker label="Segundo jogador" value={b} other={a} onChange={setB} data={data}/></div>
  <div className="mt-4 flex flex-wrap gap-2"><button type="button" className="btn-ghost" disabled={!a||!b} onClick={()=>{setA(b);setB(a)}}><ArrowLeftRight size={16}/>Trocar lados</button><button type="button" className="btn-ghost" disabled={!a&&!b} onClick={()=>{setA('');setB('')}}><X size={16}/>Limpar comparação</button></div>
  {p1&&p2?<><section className="panel mt-5 overflow-hidden"><div className="border-b border-white/10 p-4 sm:p-5"><h2 className="font-display text-lg font-extrabold">GER e estatísticas</h2><p className="mt-1 text-sm text-white/60">GER atual e histórico registrado. Valores sem registro suficiente aparecem como não informados.</p></div><div className="comparison-columns comparison-heading"><span>{name(p1)}</span><span>Indicador</span><span>{name(p2)}</span></div><CompareRow label="GER" a={ger(p1)} b={ger(p2)}/><CompareRow label="Partidas" a={stat(p1,'matches')} b={stat(p2,'matches')}/><CompareRow label="Gols" a={stat(p1,'goals')} b={stat(p2,'goals')}/><CompareRow label="Assistências" a={stat(p1,'assists')} b={stat(p2,'assists')}/><CompareRow label="Craques" a={stat(p1,'mvp_count')} b={stat(p2,'mvp_count')}/></section>
  <section className="panel mt-5 overflow-hidden"><div className="border-b border-white/10 p-4 sm:p-5"><h2 className="font-display text-lg font-extrabold">Atributos</h2><p className="mt-1 text-sm text-white/60">Habilidades atuais em uma escala de 0 a 99.</p>{(attr1?.initial||attr2?.initial)&&<p className="mt-2 text-xs leading-5 text-pitch-400">Valores iniciais acompanham o GER até serem salvos por um administrador: {[attr1?.initial&&name(p1),attr2?.initial&&name(p2)].filter(Boolean).join(' e ')}.</p>}</div>{attributesQuery.isLoading?<p className="p-5 text-sm text-white/60">Carregando atributos...</p>:attributesQuery.isError?<p className="p-5 text-sm text-red-300">Não foi possível carregar os atributos. <button className="underline" onClick={()=>void attributesQuery.refetch()}>Tentar novamente</button></p>:attributeFields.map(([label,key])=><CompareRow key={key} label={label} a={attr1?.values?.[key]??null} b={attr2?.values?.[key]??null} bars/>)}</section></>:<div className="panel mt-5 p-8 text-center"><h2 className="font-display text-lg font-extrabold">Escolha dois jogadores</h2><p className="mt-2 text-sm leading-6 text-white/60">Busque por nome ou apelido em cada lado para ver a comparação.</p></div>}
 </>}</>
}

function Picker({label,value,other,onChange,data}:{label:string;value:string;other:string;onChange:(value:string)=>void;data:Player[]}){
 const [query,setQuery]=useState(''),[open,setOpen]=useState(false),[failed,setFailed]=useState<string|null>(null)
 const player=data.find(p=>p.id===value),results=data.filter(p=>matchesPlayerSearch(p,query)).sort((a,b)=>name(a).localeCompare(name(b),'pt-BR'))
 return <section className="panel min-w-0 p-3 sm:p-5"><p className="text-xs font-bold uppercase text-white/60">{label}</p>{player?<><div className="mt-3 flex flex-wrap items-center gap-3"><Avatar name={name(player)} src={player.photo_url} size="lg"/><div className="min-w-0 flex-1"><h2 className="break-words font-bold">{name(player)}</h2>{player.nickname&&<p className="text-xs text-white/60">{player.nickname}</p>}<p className="mt-1 text-xs text-white/60">{player.primary_position||'Posição não informada'}</p><p className="text-xs text-white/60">{player.club_name||'Clube não informado'}</p></div><div className="text-pitch-400"><strong className="text-xl">{number(ger(player))}</strong><p className="text-xs">GER</p></div></div><div className="mt-3 flex flex-wrap items-center gap-3"><Link to={`/jogadores/${player.id}`} className="inline-flex items-center gap-1 text-xs font-bold text-pitch-400">Ver perfil <ArrowRight size={14}/></Link><button type="button" className="text-xs font-bold text-white/70 underline" onClick={()=>{setOpen(!open);setQuery('');setFailed(null)}}>{open?'Fechar busca':'Trocar jogador'}</button></div></>:<button type="button" className="btn-ghost mt-3 w-full" onClick={()=>setOpen(!open)}>{open?'Fechar busca':'Escolher jogador'}</button>}
  {open&&<div className="mt-3"><label className="relative block"><span className="sr-only">Buscar {label.toLowerCase()} por nome ou apelido</span><Search size={17} className="absolute left-3 top-3.5 text-white/50"/><input autoFocus className="field pl-9" placeholder="Buscar nome" value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-white/10">{results.map(p=><button type="button" key={p.id} disabled={p.id===other} onClick={()=>{if(p.id===other){setFailed(p.id);return}onChange(p.id);setOpen(false);setQuery('')}} className="flex w-full items-center gap-2 border-b border-white/10 p-3 text-left last:border-0 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-45"><Avatar name={name(p)} src={p.photo_url} size="sm"/><span className="min-w-0 flex-1"><strong className="block break-words text-xs">{name(p)}</strong><span className="text-xs text-white/60">{p.primary_position||'Posição não informada'} · GER {number(ger(p))}{p.id===other?' · Já selecionado':''}</span></span></button>)}{!results.length&&<p className="p-3 text-sm text-white/60">Nenhum jogador encontrado.</p>}</div><p className="mt-2 text-xs text-white/55">O jogador escolhido no outro lado fica indisponível.{failed&&' Escolha outro jogador.'}</p></div>}
 </section>
}

function CompareRow({label,a,b,bars=false}:{label:string;a:number|null;b:number|null;bars?:boolean}){
 const winner=a==null||b==null?'':a===b?'Empate':a>b?'Esquerda maior':'Direita maior'
 const bar=(value:number|null,reverse:boolean)=><div className={`mt-2 flex h-1.5 overflow-hidden rounded-full bg-white/10 ${reverse?'justify-end':''}`}>{value!=null&&<div className="h-full rounded-full bg-pitch-400/70" style={{width:`${Math.max(0,Math.min(99,value))/99*100}%`}}/>}</div>
 return <div className="comparison-columns comparison-row"><div><strong className={`break-words ${winner==='Esquerda maior'?'text-pitch-400':'text-white'}`}>{number(a)}</strong>{bars&&bar(a,true)}</div><div><p className="text-xs font-semibold text-white/70">{label}</p>{winner==='Empate'&&<p className="mt-1 text-[10px] text-white/50">Empate</p>}</div><div><strong className={`break-words ${winner==='Direita maior'?'text-pitch-400':'text-white'}`}>{number(b)}</strong>{bars&&bar(b,false)}</div></div>
}
