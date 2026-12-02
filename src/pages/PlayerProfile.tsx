import { useEffect, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Award, Target, Trophy, CalendarDays, Shield, X } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { usePlayers } from '@/hooks/useData'
import { useCardAttributes } from '@/hooks/useCardAttributes'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { Avatar, Empty, Loading } from '@/components/ui'
import { clubCrest } from '@/lib/brazilianClubs'
import { initialCardAttributes } from '@/utils/cardAttributes'

type HistoryRow = { match_id: string; goals: number | null; assists: number | null; saves: number | null; yellow_cards: number | null; blue_cards: number | null; red_cards: number | null; matches: { starts_at: string; venue: string | null } }
const numberOrUnknown = (value: number | null | undefined) => value == null ? 'Não informado' : value

export default function PlayerProfile() {
  const { id } = useParams()
  const { profile } = useAuth()
  const { data = [], isLoading, isError } = usePlayers(true)
  const { data: attributes = [], isLoading: attributesLoading, isError: attributesError } = useCardAttributes()
  const player = data.find(item => item.id === id)
  const [large, setLarge] = useState(false)
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null)
  const [failedCrest, setFailedCrest] = useState<string | null>(null)
  const { data: history, isLoading: historyLoading, isError: historyError } = useQuery({
    queryKey: ['player-match-history', id], enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from('player_match_stats').select('match_id,goals,assists,saves,yellow_cards,blue_cards,red_cards,matches!inner(starts_at,status,venue)').eq('player_id', id!).eq('matches.status', 'FINISHED')
      if (error) throw error
      return data as unknown as HistoryRow[]
    },
  })
  useEffect(() => {
    if (!large) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setLarge(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [large])
  if (isLoading) return <Loading />
  if (isError) return <Empty title="Não foi possível carregar o jogador" text="Tente novamente em instantes." />
  if (!player) return <Empty title="Jogador não encontrado" />

  const name = `${player.first_name} ${player.last_name}`.trim()
  const crest = clubCrest(player.club_name, player.club_crest_url)
  const photoAvailable = !!player.photo_url && failedPhoto !== player.photo_url
  const saved = attributes.find(item => item.player_id === player.id)
  const values = saved || (!attributesLoading && !attributesError ? initialCardAttributes(player) : undefined)
  const rows = values ? [['Ritmo', values.pace], ['Chute', values.shooting], ['Passe', values.passing], ['Drible', values.dribbling], ['Defesa', values.defending], ['Físico', values.physical]] as const : []
  const overall = player.card_ger ?? (player.has_rating ? Math.min(99, player.rating * 10) : 50)
  const noHistory = !historyLoading && !historyError && history?.length === 0
  const statistic = (value: number | undefined) => value == null || (value === 0 && (noHistory || historyError || historyLoading)) ? 'Não informado' : value

  return <>
    <Link to="/jogadores" className="mb-6 inline-flex items-center gap-2 text-sm text-white/50 hover:text-white"><ArrowLeft size={16} /> Jogadores</Link>
    <section className="panel overflow-hidden p-5 sm:p-7"><div className="flex flex-wrap items-start gap-5 sm:items-center">
      <button type="button" disabled={!photoAvailable} onClick={() => setLarge(true)} className="rounded-full disabled:cursor-default" aria-label={photoAvailable ? 'Ampliar foto do jogador' : 'Jogador sem foto disponível'}><Avatar name={name} src={photoAvailable ? player.photo_url : null} size="xl" /></button>
      <div className="min-w-[12rem] flex-1"><p className="label text-pitch-400">Perfil do jogador</p><h1 className="mt-2 break-words font-display text-2xl font-extrabold md:text-3xl">{name}</h1>{player.nickname && <p className="mt-1 text-sm text-white/55">{player.nickname}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-white/70"><span>{player.primary_position || 'Posição não informada'}</span><span>Camisa {player.shirt_number ?? 'não informada'}</span><span className="flex items-center gap-2">{crest && failedCrest !== crest && <img src={crest} alt="" className="h-7 w-7 object-contain" onError={() => setFailedCrest(crest)} />}{player.club_name || player.team_name || 'Clube não informado'}</span></div>
        {!player.active && profile?.role === 'ADMIN' && <p className="mt-3 inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/70">Jogador inativo</p>}
      </div>
      <div className="rounded-2xl border border-pitch-500/20 bg-pitch-500/10 px-6 py-4 text-center"><p className="text-xs font-bold uppercase tracking-wider text-white/60">GER</p><p className="mt-1 font-display text-3xl font-extrabold text-pitch-400">{overall.toFixed(2).replace('.', ',')}</p>{!player.has_rating && overall === 50 && <p className="mt-1 text-xs text-white/60">Valor inicial</p>}</div>
    </div><div className="mt-6 rounded-xl border border-white/10 bg-white/[.03] p-4 text-sm leading-6 text-white/65"><p>O GER pode evoluir com os eventos registrados: cada gol ou assistência acrescenta 0,10 ponto e cada prêmio de craque da partida acrescenta 0,25 ponto. A evolução considera eventos registrados após a implantação dessa regra.</p>{!player.has_rating && overall === 50 && <p className="mt-2">O GER 50 é um ponto de partida quando ainda não há nota informada; não representa uma avaliação recebida.</p>}</div></section>

    <section className="panel mt-6 p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="label text-pitch-400">PERFIL EM CAMPO</p><h2 className="mt-2 font-display text-xl font-extrabold">Atributos</h2><p className="mt-1 text-sm text-white/55">Notas de habilidade, separadas dos números registrados nas partidas.</p></div>{values && !saved && <span className="rounded-full bg-pitch-400/10 px-3 py-1 text-xs font-bold text-pitch-400">Valores iniciais</span>}</div>
      {attributesLoading ? <p className="mt-5 text-sm text-white/50">Carregando atributos...</p> : attributesError ? <p className="mt-5 text-sm text-red-300">Não foi possível carregar os atributos.</p> : <><div className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">{rows.map(([label, value]) => <div key={label}><div className="mb-2 flex justify-between gap-3 text-sm"><span className="text-white/75">{label}</span><strong className="text-pitch-400">{value}</strong></div><div className="h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={99} aria-valuenow={value}><div className="h-full rounded-full bg-pitch-400" style={{ width: `${Math.max(0, Math.min(99, value)) / 99 * 100}%` }} /></div></div>)}</div>{!saved && <p className="mt-5 text-xs leading-5 text-white/50">Esses valores acompanham o GER até que um administrador registre os atributos do jogador.</p>}</>}
    </section>

    <section className="mt-6"><h2 className="font-display text-xl font-extrabold">Estatísticas registradas</h2><p className="mt-1 text-sm text-white/55">Números registrados no aplicativo, incluindo ajustes administrativos.</p><div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5"><Kpi icon={<CalendarDays />} value={statistic(player.matches)} label="Partidas" /><Kpi icon={<Target />} value={statistic(player.goals)} label="Gols" /><Kpi icon={<Award />} value={statistic(player.assists)} label="Assistências" /><Kpi icon={<Trophy />} value={statistic(player.mvp_count)} label="Craques" /><Kpi icon={<Shield />} value={statistic(player.saves)} label="Defesas" /></div></section>

    <section className="panel mt-6 p-5 sm:p-6"><h2 className="font-display text-xl font-extrabold">Evolução por partida</h2><p className="mt-1 text-sm text-white/55">Registros de partidas encerradas.</p>{historyLoading ? <p className="py-8 text-sm text-white/50">Carregando histórico...</p> : historyError ? <p className="py-8 text-sm text-red-300">Não foi possível carregar o histórico.</p> : history?.length ? <div className="mt-4 space-y-2">{[...history].sort((a, b) => b.matches.starts_at.localeCompare(a.matches.starts_at)).map(row => <details key={row.match_id} className="rounded-xl bg-white/5 p-4"><summary className="cursor-pointer list-none"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{new Date(row.matches.starts_at).toLocaleDateString('pt-BR', { timeZone: 'America/Bahia' })}</strong><span className="text-sm text-white/70">{numberOrUnknown(row.goals)} gols · {numberOrUnknown(row.assists)} assistências <span className="ml-2 text-pitch-400">Detalhes</span></span></div></summary><div className="mt-3 border-t border-white/10 pt-3 text-sm leading-6 text-white/60"><p>Local: {row.matches.venue || 'Não informado'}</p><p>Defesas: {numberOrUnknown(row.saves)}</p><p>Cartões: amarelo {numberOrUnknown(row.yellow_cards)} · azul {numberOrUnknown(row.blue_cards)} · vermelho {numberOrUnknown(row.red_cards)}</p></div></details>)}</div> : <p className="py-8 text-sm text-white/50">Não há histórico de partidas informado para este jogador.</p>}</section>
    {large && player.photo_url && <div className="fixed inset-0 z-50 grid place-items-center bg-black/95 p-5" role="dialog" aria-modal="true" aria-label={`Foto de ${name}`} onClick={() => setLarge(false)}><button type="button" className="absolute right-4 top-4 flex items-center gap-2 rounded-xl bg-white/15 px-4 py-3 text-sm font-bold text-white hover:bg-white/25" onClick={() => setLarge(false)}><X size={18} /> Fechar</button><img src={player.photo_url} alt={`Foto de ${name}`} className="max-h-[80vh] max-w-full object-contain" onClick={event => event.stopPropagation()} onError={() => { setFailedPhoto(player.photo_url); setLarge(false) }} /></div>}
  </>
}

function Kpi({ icon, value, label }: { icon: ReactNode; value: number | string; label: string }) { return <div className="panel p-4"><div className="mb-3 text-pitch-500">{icon}</div><p className={`font-display font-extrabold ${typeof value === 'number' ? 'text-2xl' : 'text-sm text-white/60'}`}>{value}</p><p className="mt-1 text-xs text-white/50">{label}</p></div> }
