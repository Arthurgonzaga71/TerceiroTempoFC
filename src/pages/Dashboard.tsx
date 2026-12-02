import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, ArrowRight, CalendarDays, Check, Clock3, Goal, MapPin, Trophy, Users, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useFeed, useMatches, usePlayers } from '@/hooks/useData'
import { isConfigured, supabase } from '@/lib/supabase'
import { Loading, PageTitle, Setup } from '@/components/ui'
import RankingList from '@/components/RankingList'
import Weather from '@/components/Weather'
import type { MatchAttendance, MatchGuest } from '@/types'

const dateFormat=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',weekday:'long',day:'2-digit',month:'long'})
const timeFormat=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',hour:'2-digit',minute:'2-digit'})
const updateFormat=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',hour:'2-digit',minute:'2-digit'})

export default function Dashboard(){
  const {profile}=useAuth(),qc=useQueryClient()
  const playersQuery=usePlayers(),matchesQuery=useMatches(),feedQuery=useFeed()
  const players=playersQuery.data||[],matches=matchesQuery.data||[],feed=feedQuery.data||[]
  const nextMatch=matches.find(m=>m.status==='SCHEDULED'&&new Date(m.starts_at).getTime()>=Date.now())
  const [busy,setBusy]=useState(false),[online,setOnline]=useState(navigator.onLine)
  useEffect(()=>{const update=()=>setOnline(navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)}},[])
  const attendance=useQuery({queryKey:['attendance',nextMatch?.id],enabled:!!nextMatch,refetchInterval:30000,queryFn:async()=>{const{data,error}=await supabase.from('match_attendance').select('*').eq('match_id',nextMatch!.id);if(error)throw error;return data as MatchAttendance[]}})
  const guests=useQuery({queryKey:['guests',nextMatch?.id],enabled:!!nextMatch,refetchInterval:30000,queryFn:async()=>{const{data,error}=await supabase.from('match_guests').select('*').eq('match_id',nextMatch!.id);if(error)throw error;return data as MatchGuest[]}})
  const evaluations=useQuery({queryKey:['dashboard-evaluations',profile?.organization_id],enabled:!!profile?.player_id,refetchInterval:60000,queryFn:async()=>{const{data,error}=await supabase.from('evaluation_rounds').select('id,closes_at').gt('closes_at',new Date().toISOString());if(error)throw error;return data}})
  const payments=useQuery({queryKey:['dashboard-payments',profile?.player_id],enabled:!!profile?.player_id,refetchInterval:60000,queryFn:async()=>{const{data,error}=await supabase.from('monthly_payments').select('id,status').eq('player_id',profile!.player_id!).in('status',['PENDING','SUBMITTED','REJECTED']);if(error)throw error;return data}})
  const mine=attendance.data?.find(item=>item.player_id===profile?.player_id),player=players.find(item=>item.id===profile?.player_id)
  const activeIds=new Set(players.map(p=>p.id)),confirmed=(attendance.data||[]).filter(item=>item.status==='CONFIRMED'&&activeIds.has(item.player_id)).length,guestCount=(guests.data||[]).filter(item=>item.confirmed).length
  const ranking=[...players].sort((a,b)=>b.goals-a.goals)
  const status=mine?.status==='CONFIRMED'?'Presença confirmada':mine?.status==='DECLINED'?'Ausência informada':(mine?.status as string)==='INJURED'?'Lesão informada':'Aguardando sua resposta'
  const pending:{text:string;to:string}[]=[]
  if(nextMatch&&profile?.player_id&&attendance.isSuccess&&(!mine||mine.status==='PENDING'))pending.push({text:'Confirme sua presença na próxima partida',to:'/partidas'})
  if(evaluations.data?.length)pending.push({text:`${evaluations.data.length} ${evaluations.data.length===1?'avaliação aberta':'avaliações abertas'}`,to:'/avaliacoes'})
  if(payments.data?.some(item=>item.status==='SUBMITTED'))pending.push({text:'Comprovante aguardando conferência',to:'/financeiro'})
  if(payments.data?.some(item=>item.status==='PENDING'))pending.push({text:'Mensalidade pendente',to:'/financeiro'})
  if(payments.data?.some(item=>item.status==='REJECTED'))pending.push({text:'Comprovante rejeitado para revisar',to:'/financeiro'})
  const updated=[playersQuery.dataUpdatedAt,matchesQuery.dataUpdatedAt,...(nextMatch?[attendance.dataUpdatedAt,guests.dataUpdatedAt]:[])].filter(Boolean)
  const hasStaleData=!online||playersQuery.isError||matchesQuery.isError||(!!nextMatch&&(attendance.isError||guests.isError))
  async function changeAttendance(value:'CONFIRMED'|'DECLINED'){
    if(!nextMatch||busy)return;setBusy(true)
    const{error}=await supabase.rpc('set_my_attendance',{target_match:nextMatch.id,attendance_status:value});setBusy(false)
    if(error)return toast.error(error.message)
    await Promise.all([qc.invalidateQueries({queryKey:['attendance',nextMatch.id]}),qc.invalidateQueries({queryKey:['matches']})]);toast.success(value==='CONFIRMED'?'Presença confirmada':'Ausência registrada')
  }
  if(!isConfigured)return <><PageTitle title="Início"/><Setup/></>
  if(playersQuery.isLoading||matchesQuery.isLoading)return <Loading/>
  return <div className="home-dashboard">
    <header className="home-heading"><div><p className="home-kicker">SEU ESPAÇO NO TERCEIRO TEMPO</p><h1>Fala{profile?.full_name?`, ${profile.full_name.split(' ')[0]}`:''} <span>✦</span></h1><p>Seu futebol, sua turma, seus números.</p></div><div className={`home-update ${hasStaleData?'home-update-warning':''}`} role="status"><span/>{hasStaleData?'Dados podem estar desatualizados':updated.length?`Atualizado às ${updateFormat.format(new Date(Math.min(...updated)))}`:'Aguardando atualização'}</div></header>
    <div className="home-primary-grid"><div className="home-main-column">
      {matchesQuery.isError&&!matchesQuery.data?<div className="panel p-5 text-sm text-red-300">Não foi possível carregar as partidas. <button className="underline" onClick={()=>void matchesQuery.refetch()}>Tentar novamente</button></div>:<section className="home-match"><div className="home-match-decoration" aria-hidden="true"/><div className="home-match-content"><div className="home-match-head"><span className="home-match-badge"><span/>PRÓXIMA PARTIDA</span><Link to="/partidas" className="home-text-link">Ver calendário <ArrowRight size={15}/></Link></div>{nextMatch?<><div className="home-match-body"><div><p className="home-match-overline">DIA DE JOGO</p><h2>{dateFormat.format(new Date(nextMatch.starts_at))}</h2><div className="home-match-meta"><span><Clock3 size={15}/>{timeFormat.format(new Date(nextMatch.starts_at))}{nextMatch.ends_at?` às ${timeFormat.format(new Date(nextMatch.ends_at))}`:''}</span><span><MapPin size={15}/>{nextMatch.venue||'Local a definir'}</span></div></div><div className="home-match-count"><Users size={18}/><div><strong>{attendance.isSuccess&&guests.isSuccess&&!playersQuery.isError?confirmed+guestCount:'—'}</strong><span>confirmados</span></div></div></div><div className="home-match-divider"/><div className="home-presence"><div><p className="home-presence-label">SUA PRESENÇA</p><p className="home-presence-status"><span className={mine?.status==='CONFIRMED'?'home-status-dot is-confirmed':'home-status-dot'}/>{attendance.isLoading?'Carregando...':attendance.isError?'Resposta indisponível':profile?.player_id?status:'Perfil não vinculado'}</p><p className="home-presence-detail">{attendance.isSuccess&&guests.isSuccess&&!playersQuery.isError?`${confirmed} mensalistas · ${guestCount} convidados`:attendance.isError||guests.isError||playersQuery.isError?'Confirmações indisponíveis':'Carregando confirmações...'}</p></div><div className="home-presence-actions"><button type="button" className={`home-action ${mine?.status==='CONFIRMED'?'home-action-selected':''}`} disabled={busy||!profile?.player_id||attendance.isError||attendance.isLoading||!online} onClick={()=>void changeAttendance('CONFIRMED')} aria-pressed={mine?.status==='CONFIRMED'}><Check size={16}/>Vou jogar</button><button type="button" className={`home-action home-action-secondary ${mine?.status==='DECLINED'?'home-action-selected':''}`} disabled={busy||!profile?.player_id||attendance.isError||attendance.isLoading||!online} onClick={()=>void changeAttendance('DECLINED')} aria-pressed={mine?.status==='DECLINED'}><X size={16}/>Não vou</button></div></div><p className="home-deadline"><Clock3 size={13}/> Prazo habitual: {new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',weekday:'long'}).format(new Date(nextMatch.starts_at))}, às 12h.</p></>:<div className="home-match-empty"><h2>Nenhuma partida agendada</h2><p>Quando uma partida for criada, ela aparecerá aqui.</p>{profile?.role==='ADMIN'&&<Link to="/partidas" className="home-action mt-4">Cadastrar partida <ArrowRight size={15}/></Link>}</div>}</div></section>}

    </div><aside className="home-side-column"><section className="home-attention"><div className="home-side-heading"><span className="home-side-icon"><AlertCircle size={19}/></span><div><p className="home-kicker">PRA NÃO ESQUECER</p><h2>Suas pendências</h2></div></div>{(evaluations.isError||payments.isError||attendance.isError)&&<p className="home-attention-empty">Algumas pendências não puderam ser carregadas.</p>}{pending.length?<div className="home-pending-list">{pending.map(item=><Link to={item.to} key={item.text}><span className="home-pending-dot"/>{item.text}<ArrowRight size={15}/></Link>)}</div>:!(evaluations.isError||payments.isError||attendance.isError)&&<div className="home-all-clear"><span><Check size={16}/></span><div><strong>{evaluations.isLoading||payments.isLoading?'Verificando...':'Tudo em dia'}</strong><p>Nenhuma pendência no momento.</p></div></div>}<div className="home-attention-links"><Link to="/avaliacoes">Avaliações <ArrowRight size={13}/></Link><Link to="/financeiro">Financeiro <ArrowRight size={13}/></Link></div></section><Weather matchStartsAt={nextMatch?.starts_at}/></aside></div>
      <section className="home-numbers"><div className="home-section-title"><div><p className="home-kicker">SEU DESEMPENHO</p><h2>Meus números</h2></div><Link to="/perfil" className="home-section-link">Ver perfil <ArrowRight size={15}/></Link></div>{player?<div className="home-stats"><Stat label="GER" value={Math.floor(player.card_ger??(player.has_rating?player.rating*10:50))} icon={<Trophy size={17}/>}/><Stat label="Gols" value={player.goals} icon={<Goal size={17}/>}/><Stat label="Assistências" value={player.assists} icon={<Users size={17}/>}/><Stat label="Partidas" value={player.matches} icon={<CalendarDays size={17}/>}/></div>:<div className="home-empty">{playersQuery.isError?'Não foi possível carregar seus números.':'Seu perfil ainda não está vinculado a um jogador ativo.'}</div>}</section>
    <div className={`home-bottom-grid ${feed.length===0?'home-bottom-grid-full':''}`}><section><div className="home-section-title"><div><p className="home-kicker">QUEM TÁ GUARDANDO</p><h2>Artilharia</h2></div><Link className="home-section-link" to="/rankings">Ver ranking <ArrowRight size={15}/></Link></div><RankingList players={ranking}/></section>{feed.length>0&&<section className="home-news"><p className="home-kicker">NO TERCEIRO TEMPO</p><h2>Novidades da turma</h2><div>{feed.slice(0,3).map(item=><p key={item.id}>{item.message}</p>)}</div></section>}</div>
  </div>
}
function Stat({label,value,icon}:{label:string;value:number;icon:React.ReactNode}){return <div className="home-stat"><span className="home-stat-icon">{icon}</span><strong>{value}</strong><span className="home-stat-label">{label}</span></div>}
