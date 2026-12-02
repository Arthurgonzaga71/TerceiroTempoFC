import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Camera, LockKeyhole, Pencil, Save } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { useMatches, usePlayers } from '@/hooks/useData'
import { useCardAttributes } from '@/hooks/useCardAttributes'
import { initialCardAttributes } from '@/utils/cardAttributes'
import { clubCrest } from '@/lib/brazilianClubs'
import { Avatar, PageTitle } from '@/components/ui'
import ClubFields from '@/components/ClubFields'

export default function Profile() {
  const { profile, session, refreshProfile } = useAuth()
  const { data: players = [], isLoading: playersLoading, isError: playersError } = usePlayers(true)
  const matchesQuery=useMatches(),attributesQuery=useCardAttributes()
  const qc = useQueryClient()
  const player = players.find(p => p.id === profile?.player_id)
  const [editing,setEditing]=useState(false),[failedCrest,setFailedCrest]=useState<string|null>(null)
  const nextMatch=(matchesQuery.data||[]).find(match=>match.status==='SCHEDULED'&&new Date(match.starts_at).getTime()>=Date.now())
  const attendance=useQuery({queryKey:['attendance',nextMatch?.id,'player',profile?.player_id],enabled:!!nextMatch&&!!profile?.player_id,queryFn:async()=>{const{data,error}=await supabase.from('match_attendance').select('status').eq('match_id',nextMatch!.id).eq('player_id',profile!.player_id!).maybeSingle();if(error)throw error;return data}})
  const currentMonth=(()=>{const parts=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Bahia',year:'numeric',month:'2-digit'}).formatToParts(new Date());return `${parts.find(p=>p.type==='year')?.value}-${parts.find(p=>p.type==='month')?.value}-01`})()
  const payment=useQuery({queryKey:['profile-current-payment',profile?.player_id,currentMonth],enabled:!!profile?.player_id,queryFn:async()=>{const{data,error}=await supabase.from('monthly_payments').select('status,amount').eq('player_id',profile!.player_id!).eq('competence',currentMonth).maybeSingle();if(error)throw error;return data}})
  const [name, setName] = useState(profile?.full_name || '')
  const [position, setPosition] = useState<string | null>(null)
  const selectedPosition = position ?? player?.primary_position ?? ''
  const [email, setEmail] = useState(session?.user.email || '')
  const [password, setPassword] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offsetX, setOffsetX] = useState(50)
  const [offsetY, setOffsetY] = useState(50)
  const [nationalTeam, setNationalTeam] = useState<string | null>(null)
  const [club, setClub] = useState<string | null>(null)
  const [crest, setCrest] = useState<string | null>(null)
  const [shirt, setShirt] = useState<string | null>(null)
  useEffect(() => { if (!file) { setPreview(null); return }; const url = URL.createObjectURL(file); setPreview(url); return () => URL.revokeObjectURL(url) }, [file])
  const { data: sport } = useQuery({ queryKey: ['sport-profile', profile?.player_id], enabled: !!profile?.player_id, queryFn: async () => { const { data, error } = await supabase.from('players').select('national_team,club_name,club_crest_url,shirt_number').eq('id', profile!.player_id!).single(); if (error) throw error; return data } })
  const [busy, setBusy] = useState(false)
  const { data: positionRows = [], isLoading: loadingPositions, isError: positionError } = useQuery({
    queryKey: ['positions'],
    queryFn: async () => {
      const { data, error } = await supabase.from('positions').select('name').order('name')
      if (error) throw error
      return data as { name: string }[]
    },
    enabled: !!session,
  })
  const positions = positionRows.map(item => item.name)
  if (selectedPosition && !positions.includes(selectedPosition)) positions.unshift(selectedPosition)
  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    let photo: string | null = null
    if (file && session) {
      let cropped: Blob
      try { cropped = await cropPhoto(file, zoom, offsetX, offsetY) } catch { setBusy(false); return toast.error('Não foi possível recortar a imagem') }
      const path = `${session.user.id}/avatar-${Date.now()}.jpg`
      const { error } = await supabase.storage.from('players').upload(path, cropped, { contentType: 'image/jpeg' })
      if (error) { setBusy(false); return toast.error(error.message) }
      photo = supabase.storage.from('players').getPublicUrl(path).data.publicUrl
    }
    const { error } = await supabase.rpc('update_my_profile', { full_name_input: name, position_input: selectedPosition, avatar_input: photo })
    if (error) { setBusy(false); return toast.error(error.message) }
    const { error: sportError } = await supabase.rpc('update_my_sport_profile', { national_team_input: nationalTeam ?? sport?.national_team ?? '', club_input: club ?? sport?.club_name ?? '', shirt_number_input: (shirt ?? (sport?.shirt_number == null ? '' : String(sport.shirt_number))) === '' ? null : Number(shirt ?? sport?.shirt_number) })
    if (sportError) { setBusy(false); return toast.error('Dados básicos salvos, mas não foi possível salvar os dados esportivos. Confira os campos e tente novamente.') }
    const { error: clubError } = await supabase.rpc('update_my_club', { club_input: club ?? sport?.club_name ?? '', crest_input: crest ?? sport?.club_crest_url ?? '' })
    if (clubError) { setBusy(false); return toast.error('Dados básicos e esportivos salvos, mas não foi possível salvar o clube. Confira os campos e tente novamente.') }
    const authUpdate: Record<string, string> = {}
    if (email && email !== session?.user.email) authUpdate.email = email
    if (password) authUpdate.password = password
    if (Object.keys(authUpdate).length) {
      const { error: authError } = await supabase.auth.updateUser(authUpdate)
      if (authError) { setBusy(false); return toast.error('Dados do jogador salvos, mas não foi possível atualizar o acesso: '+authError.message) }
    }
    await refreshProfile().catch(error => console.error('Não foi possível atualizar o perfil na tela:', error))
    setBusy(false)
    await Promise.all([qc.invalidateQueries({ queryKey: ['players'] }),qc.invalidateQueries({ queryKey: ['sport-profile',profile?.player_id] })])
    setFile(null)
    setPassword('')
    setEditing(false)
    toast.success('Perfil atualizado')
  }

  const savedAttributes=attributesQuery.data?.find(item=>item.player_id===player?.id)
  const attributes=player&&(savedAttributes||(!attributesQuery.isLoading&&!attributesQuery.isError?initialCardAttributes(player):undefined))
  const skills=attributes?[['Ritmo',attributes.pace],['Chute',attributes.shooting],['Passe',attributes.passing],['Drible',attributes.dribbling],['Defesa',attributes.defending],['Físico',attributes.physical]] as const:[]
  const crestUrl=clubCrest(player?.club_name,player?.club_crest_url)
  const attendanceText=attendance.isLoading?'Carregando resposta...':attendance.isError?'Resposta indisponível':!profile?.player_id?'Perfil não vinculado':attendance.data?.status==='CONFIRMED'?'Você confirmou presença':attendance.data?.status==='DECLINED'?'Você informou ausência':attendance.data?.status==='INJURED'?'Você informou lesão':'Você ainda não respondeu'
  const paymentText=payment.isLoading?'Carregando...':payment.isError?'Informação indisponível':!payment.data?'Nenhuma cobrança neste mês':({PENDING:'Pendente',SUBMITTED:'Em conferência',PAID:'Paga',REJECTED:'Comprovante rejeitado'} as Record<string,string>)[payment.data.status]||'Situação indisponível'
  return <><PageTitle eyebrow="Sua conta" title="Meu perfil"/>
    {!editing?<><section className="panel p-5 sm:p-7"><div className="flex flex-wrap items-center gap-5"><Avatar name={profile?.full_name||'Jogador'} src={player?.photo_url||profile?.avatar_url} size="xl"/><div className="min-w-[12rem] flex-1"><p className="label text-pitch-400">SEU PERFIL</p><h2 className="mt-2 break-words font-display text-2xl font-extrabold">{player?(player.first_name+' '+player.last_name):profile?.full_name||'Jogador'}</h2>{player?.nickname&&<p className="mt-1 text-sm text-white/60">{player.nickname}</p>}<div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-white/70"><span>{player?.primary_position||'Posição não informada'}</span><span>Camisa {player?.shirt_number??'não informada'}</span><span className="flex items-center gap-2">{crestUrl&&failedCrest!==crestUrl&&<img src={crestUrl} alt="" className="h-6 w-6 object-contain" onError={()=>setFailedCrest(crestUrl)}/>} {player?.club_name||'Clube não informado'}</span></div></div><div className="rounded-xl bg-pitch-400/10 px-5 py-3 text-center"><p className="text-xs text-white/60">GER</p><strong className="text-2xl text-pitch-400">{player?(player.card_ger??(player.has_rating?player.rating*10:50)).toLocaleString('pt-BR',{maximumFractionDigits:2}):'—'}</strong></div><button type="button" className="btn-primary" onClick={()=>setEditing(true)}><Pencil size={16}/>Editar perfil</button></div>{playersError&&<p className="mt-4 text-sm text-red-300">Não foi possível carregar os dados do jogador.</p>}{!playersLoading&&!playersError&&!player&&<p className="mt-4 text-sm text-white/60">Sua conta ainda não está vinculada a um jogador.</p>}</section>
    <div className="mt-5 grid gap-4 lg:grid-cols-2"><section className="panel p-5"><p className="label text-pitch-400">PRÓXIMA PARTIDA</p>{matchesQuery.isLoading?<p className="mt-3 text-white/60">Carregando...</p>:matchesQuery.isError?<p className="mt-3 text-red-300">Não foi possível carregar a partida.</p>:nextMatch?<><h2 className="mt-2 font-display text-xl font-extrabold">{new Date(nextMatch.starts_at).toLocaleString('pt-BR',{timeZone:'America/Bahia',dateStyle:'full',timeStyle:'short'})}</h2><p className="mt-2 text-sm text-white/65">{nextMatch.venue||'Local a definir'} · {attendanceText}</p><Link to="/partidas" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-pitch-400">Ver partida e presença <ArrowRight size={16}/></Link></>:<p className="mt-3 text-sm text-white/60">Nenhuma partida agendada.</p>}</section><section className="panel p-5"><p className="label text-pitch-400">MENSALIDADE ATUAL</p><h2 className="mt-2 font-display text-xl font-extrabold">{profile?.player_id?paymentText:'Perfil não vinculado'}</h2>{payment.data&&<p className="mt-2 text-sm text-white/65">{Number(payment.data.amount).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</p>}<Link to="/financeiro" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-pitch-400">Ver mensalidades <ArrowRight size={16}/></Link></section></div>
    <section className="mt-6"><h2 className="font-display text-xl font-extrabold">Meus números</h2><p className="mt-1 text-sm text-white/60">Histórico registrado no aplicativo.</p><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Partidas',player?.matches],['Gols',player?.goals],['Assistências',player?.assists],['Craques',player?.mvp_count]].map(([label,value])=><div key={String(label)} className="panel p-4"><p className="font-display text-2xl font-extrabold text-pitch-400">{value==null?'—':String(value)}</p><p className="mt-1 text-xs text-white/60">{label}</p></div>)}</div></section>
    <section className="panel mt-6 p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-display text-xl font-extrabold">Meus atributos</h2><p className="mt-1 text-sm text-white/60">Notas de habilidade, separadas dos números de partidas.</p></div>{attributes&&!savedAttributes&&<span className="rounded-full bg-pitch-400/10 px-3 py-1 text-xs font-bold text-pitch-400">Valores iniciais</span>}</div>{attributes?<><div className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">{skills.map(([label,value])=><div key={label}><div className="mb-2 flex justify-between text-sm"><span className="text-white/75">{label}</span><strong className="text-pitch-400">{value}</strong></div><div className="h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={99} aria-valuenow={value}><div className="h-full rounded-full bg-pitch-400" style={{width:(Math.max(0,Math.min(99,value))/99*100)+'%'}}/></div></div>)}</div>{!savedAttributes&&<p className="mt-4 text-xs leading-5 text-white/60">Esses valores acompanham o GER até que um administrador registre os atributos.</p>}</>:<p className="mt-4 text-sm text-white/60">{attributesQuery.isError?'Não foi possível carregar os atributos.':playersLoading||attributesQuery.isLoading?'Carregando atributos...':'Atributos indisponíveis.'}</p>}</section>
    <div className="mt-6 grid gap-3 sm:grid-cols-3">{[['Avaliações','/avaliacoes'],['Partidas','/partidas'],...(player?[['Meu perfil de jogador','/jogadores/'+player.id]]:[])].map(([label,to])=><Link key={to} to={to} className="panel flex items-center justify-between gap-2 p-4 font-bold text-pitch-400">{label}<ArrowRight size={16}/></Link>)}</div></>:<form onSubmit={save} className="panel space-y-6 p-5 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="label text-pitch-400">SEUS DADOS</p><h2 className="mt-1 font-display text-xl font-extrabold">Editar perfil</h2></div><button type="button" disabled={busy} className="btn-ghost" onClick={()=>setEditing(false)}>Voltar ao perfil</button></div>
    <section><h3 className="font-bold">Foto</h3><div className="mt-4 flex items-center gap-4"><label className="relative cursor-pointer"><Avatar name={name} src={preview||player?.photo_url||profile?.avatar_url} size="xl"/><span className="absolute bottom-0 right-0 grid h-8 w-8 place-items-center rounded-full bg-pitch-500 text-pitch-950"><Camera size={15}/></span><input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setFile(e.target.files?.[0]||null)}/></label><div><p className="font-bold">Escolher foto</p><p className="text-sm text-white/60">A imagem será salva ao confirmar as alterações.</p>{file&&<p className="mt-1 break-all text-xs text-white/60">{file.name}</p>}</div></div>{preview&&<div className="mt-4 space-y-3"><p className="text-sm">Ajuste o enquadramento antes de salvar</p><PhotoCropPreview src={preview} zoom={zoom} x={offsetX} y={offsetY}/>{[['Zoom',zoom,setZoom,1,3,.01],['Horizontal',offsetX,setOffsetX,0,100,1],['Vertical',offsetY,setOffsetY,0,100,1]].map(([label,value,set,min,max,step])=><label key={String(label)} className="block text-sm">{String(label)}<input className="ml-3" type="range" min={Number(min)} max={Number(max)} step={Number(step)} value={Number(value)} onChange={e=>(set as (n:number)=>void)(Number(e.target.value))}/></label>)}<button type="button" className="btn-ghost" onClick={()=>setFile(null)}>Cancelar foto</button></div>}</section>
    <section className="space-y-4 border-t border-white/10 pt-5"><h3 className="font-bold">Dados do jogador</h3><label className="block text-sm">Nome completo<input required className="field mt-1" value={name} onChange={e=>setName(e.target.value)}/></label><label className="block text-sm">Posição<select required className="field mt-1" value={selectedPosition} onChange={e=>setPosition(e.target.value)}><option value="" disabled>{loadingPositions?'Carregando posições...':'Escolha sua posição'}</option>{positions.map(item=><option key={item} value={item}>{item}</option>)}</select></label>{positionError&&<p className="text-sm text-red-300">Não foi possível carregar as posições.</p>}<label className="block text-sm">Seleção<input className="field mt-1" value={nationalTeam??sport?.national_team??''} onChange={e=>setNationalTeam(e.target.value)}/></label><label className="block text-sm">Camisa<input type="number" min="0" max="999" className="field mt-1" value={shirt??sport?.shirt_number??''} onChange={e=>setShirt(e.target.value)}/></label></section>
    <section className="space-y-3 border-t border-white/10 pt-5"><h3 className="font-bold">Clube</h3><ClubFields club={club??sport?.club_name??''} crest={crest??sport?.club_crest_url??''} onClub={value=>{setClub(value);setCrest('')}} onCrest={setCrest}/></section>
    <section className="space-y-4 border-t border-white/10 pt-5"><h3 className="font-bold">Contato e senha</h3><label className="block text-sm">E-mail<input required type="email" className="field mt-1" value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="block text-sm">Nova senha <span className="text-white/60">(opcional)</span><span className="relative mt-1 block"><LockKeyhole className="absolute left-4 top-3.5 text-white/40" size={17}/><input type="password" minLength={8} className="field pl-11" placeholder="Mínimo de 8 caracteres" value={password} onChange={e=>setPassword(e.target.value)}/></span></label></section><div className="flex flex-wrap gap-3 border-t border-white/10 pt-5"><button disabled={busy||positionError} className="btn-primary"><Save size={16}/>{busy?'Salvando...':'Salvar alterações'}</button><button type="button" disabled={busy} className="btn-ghost" onClick={()=>setEditing(false)}>Voltar ao perfil</button></div></form>}
  </>
}

async function cropPhoto(file: File, zoom: number, x: number, y: number): Promise<Blob> {
  const url=URL.createObjectURL(file)
  try {
    const img=new Image(); img.src=url; await img.decode()
    const size=Math.min(img.naturalWidth,img.naturalHeight)/zoom
    const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=512
    const context=canvas.getContext('2d'); if(!context) throw Error('canvas')
    context.drawImage(img,(img.naturalWidth-size)*x/100,(img.naturalHeight-size)*y/100,size,size,0,0,512,512)
    return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('image')),'image/jpeg',.9))
  } finally { URL.revokeObjectURL(url) }
}

function PhotoCropPreview({src,zoom,x,y}:{src:string;zoom:number;x:number;y:number}) {
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{ let cancelled=false; const img=new Image(); img.src=src; img.onload=()=>{if(cancelled||!ref.current)return;const size=Math.min(img.naturalWidth,img.naturalHeight)/zoom;ref.current.getContext('2d')?.drawImage(img,(img.naturalWidth-size)*x/100,(img.naturalHeight-size)*y/100,size,size,0,0,512,512)}; return ()=>{cancelled=true} },[src,zoom,x,y])
  return <canvas ref={ref} width={512} height={512} aria-label="Prévia do recorte" className="h-48 w-48 rounded-full bg-black"/>
}
