import{useMemo,useState}from'react'
import{Link,Navigate}from'react-router-dom'
import{Minus,Plus,RefreshCw,Shuffle,Users}from'lucide-react'
import{toast}from'sonner'
import{useQuery,useQueryClient}from'@tanstack/react-query'
import{useAuth}from'@/contexts/AuthContext'
import{usePlayers}from'@/hooks/useData'
import{supabase}from'@/lib/supabase'
import{Avatar,PageTitle}from'@/components/ui'
import TeamBuilder from '@/components/TeamBuilder'
import MemberManager from '@/components/MemberManager'
import{matchesPlayerSearch}from'@/utils/playerSearch'

const metrics=[['goals','Gols'],['assists','Assistências'],['matches','Partidas — ajuste histórico'],['yellow_cards','Cartão amarelo'],['blue_cards','Cartão azul'],['red_cards','Cartão vermelho'],['mvp_count','Craque da partida']] as const
type Tab='counter'|'teams'|'players'
type Counter={player_id:string;metric:string;value:number}

export default function Admin(){
  const{profile}=useAuth();const[tab,setTab]=useState<Tab>('counter')
  if(profile?.role!=='ADMIN')return <Navigate to="/app"/>
  return <><PageTitle eyebrow="Controle total" title="Administração"/><div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{[['Partidas','/partidas'],['Usuários','/admin/usuarios'],['Atributos','/admin/atributos'],['Avaliações','/avaliacoes'],['Financeiro','/financeiro']].map(([label,to])=><Link className="panel p-4 text-sm font-bold text-pitch-400 hover:bg-white/5" key={to} to={to}>{label} →</Link>)}</div><div className="mb-7 flex gap-2 overflow-x-auto scrollbar-none"><TabButton active={tab==='counter'} onClick={()=>setTab('counter')} icon={<Plus/>}>Ajustes históricos</TabButton><TabButton active={tab==='teams'} onClick={()=>setTab('teams')} icon={<Shuffle/>}>Formar times</TabButton><TabButton active={tab==='players'} onClick={()=>setTab('players')} icon={<Users/>}>Mensalistas</TabButton></div>{tab==='counter'?<QuickCounter/>:tab==='teams'?<TeamBuilder/>:<MemberManager organizationId={profile.organization_id}/>}</>
}

function TabButton({active,onClick,icon,children}:{active:boolean;onClick:()=>void;icon:React.ReactNode;children:React.ReactNode}){return <button onClick={onClick} className={`chip flex shrink-0 items-center gap-2 ${active?'chip-active':''}`}><span className="[&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>{children}</button>}

function QuickCounter(){
  const{data:players=[]}=usePlayers();const[metric,setMetric]=useState('goals');const[busy,setBusy]=useState('');const[search,setSearch]=useState('');const qc=useQueryClient()
  const{data:counters=[]}=useQuery({queryKey:['ranking-counters'],queryFn:async()=>{const{data,error}=await supabase.from('ranking_counters').select('player_id,metric,value');if(error)throw error;return data as Counter[]}})
  const values=useMemo(()=>new Map(counters.filter(c=>c.metric===metric).map(c=>[c.player_id,c.value])),[counters,metric])
  async function change(playerId:string,amount:number){if(busy)return;const previous=values.get(playerId)||0;setBusy(playerId);const{data:newValue,error}=await supabase.rpc('increment_ranking_counter',{target_player:playerId,target_metric:metric,amount});if(error){setBusy('');return toast.error(error.message)}await Promise.all([qc.invalidateQueries({queryKey:['ranking-counters']}),qc.invalidateQueries({queryKey:['players']}),qc.invalidateQueries({queryKey:['card-attributes']})]);setBusy('');if(amount>0){const player=players.find(p=>p.id===playerId);const label=metrics.find(([key])=>key===metric)?.[1]||metric;supabase.functions.invoke('send-ranking-update',{body:{playerName:player?.nickname||player?.first_name||'Jogador',metricLabel:label,value:newValue}}).then(({error:pushError})=>{if(pushError)console.warn('Notificação não enviada:',pushError.message)})}toast.success(`Ajuste histórico: ${previous} → ${newValue}`)}
  return <section><div className="panel mb-5 p-5"><label className="label">Modalidade do ranking</label><select className="field mt-2" value={metric} onChange={e=>setMetric(e.target.value)}>{metrics.map(([value,label])=><option className="bg-[#102019]" value={value} key={value}>{label}</option>)}</select><p className="mt-3 text-xs text-white/30">Cada toque em + registra um ponto para a modalidade selecionada e gera auditoria.</p></div><label className="mb-4 block"><span className="sr-only">Buscar jogador</span><input className="field" placeholder="Buscar jogador por nome ou apelido" value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="panel overflow-hidden">{players.filter(p=>matchesPlayerSearch(p,search)).map(p=><div key={p.id} className="flex items-center gap-3 border-b border-white/[.05] p-4 last:border-0"><Avatar name={p.nickname||p.first_name} src={p.photo_url} size="sm"/><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{p.nickname||`${p.first_name} ${p.last_name}`}</p><p className="text-xs text-white/30">{p.primary_position}</p></div><button className="btn-ghost !h-9 !w-9 !p-0" disabled={!!busy||!values.get(p.id)} onClick={()=>change(p.id,-1)}><Minus size={15}/></button><span className="w-9 text-center font-display text-xl font-extrabold">{values.get(p.id)||0}</span><button className="btn-primary !h-10 !w-10 !p-0" disabled={!!busy} onClick={()=>change(p.id,1)}>{busy===p.id?<RefreshCw className="animate-spin" size={16}/>:<Plus size={18}/>}</button></div>)}{!players.filter(p=>matchesPlayerSearch(p,search)).length&&<p className="p-5 text-sm text-white/50">Nenhum jogador encontrado.</p>}</div></section>
}
