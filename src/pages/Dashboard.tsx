import { CalendarDays, ChevronRight, Flame, Goal, Trophy, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useFeed, useMatches, usePlayers } from '@/hooks/useData'
import { isConfigured } from '@/lib/supabase'
import { fmtDate, statusLabel } from '@/lib/utils'
import { Avatar, Empty, Loading, PageTitle, Setup } from '@/components/ui'
import RankingList from '@/components/RankingList'

export default function Dashboard() {
  const { data: players = [], isLoading } = usePlayers()
  const { data: matches = [] } = useMatches()
  const { data: feed = [] } = useFeed()
  if (!isConfigured) return <><PageTitle eyebrow="Bem-vindo ao Terceiro Tempo" title="O jogo começa aqui" /><Setup /></>
  if (isLoading) return <Loading />
  const ranked = [...players].sort((a, b) => b.goals - a.goals)
  const star = [...players].sort((a, b) => b.rating - a.rating)[0]
  const nextMatch = matches.find(m => m.status === 'SCHEDULED' && new Date(m.starts_at).getTime() >= Date.now())
  return <>
    <PageTitle eyebrow="Seu futebol em um só lugar" title="Visão geral">
      <Link to="/partidas" className="btn-ghost hidden sm:inline-flex"><CalendarDays size={16} /> Ver partidas</Link>
    </PageTitle>

    <section className="dashboard-hero relative mb-6 overflow-hidden rounded-[26px] p-6 sm:p-8">
      <div className="dashboard-pitch" aria-hidden="true" />
      <div className="relative grid gap-8 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <span className="hero-tag"><span /> A TEMPORADA ESTÁ EM CAMPO</span>
          <h2 className="mt-5 max-w-xl font-display text-3xl font-extrabold leading-[1.12] tracking-tight sm:text-4xl">Seu jogo. Sua turma.<br /><span className="text-pitch-400">Sua história.</span></h2>
          <p className="mt-4 max-w-md text-sm leading-6 text-white/70">Acompanhe os números, confirme presença e viva cada partida com a sua galera.</p>
          <div className="mt-6 flex flex-wrap gap-3"><Link to="/partidas" className="btn-primary">Ver partidas <CalendarDays size={16} /></Link><Link to="/rankings" className="btn-ghost">Explorar rankings <ChevronRight size={16} /></Link></div>
        </div>
        <div className="hero-next min-w-[220px]"><p className="label">Próxima partida</p><p className="mt-3 font-display text-lg font-extrabold">{nextMatch ? fmtDate(nextMatch.starts_at) : 'A definir'}</p><p className="mt-1 text-sm text-white/60">{nextMatch?.venue || (nextMatch ? 'Local a definir' : 'Fique de olho no calendário')}</p></div>
      </div>
    </section>

    <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
      <Overview icon={Users} label="Jogadores" value={players.length} />
      <Overview icon={CalendarDays} label="Partidas" value={matches.length} />
      <Overview icon={Goal} label="Gols registrados" value={players.reduce((sum, player) => sum + player.goals, 0)} />
    </div>
    <div className="grid gap-8 xl:grid-cols-[minmax(0,1.25fr)_minmax(300px,.75fr)]">
      <section><SectionTitle icon={Goal} title="Artilharia" description="Quem está balançando as redes" to="/rankings" /><RankingList players={ranked} /></section>
      <div className="space-y-8">
        <section><SectionTitle icon={Trophy} title="Destaque" description="Maior nota entre os jogadores" to="/jogadores" />
          {star ? <div className="panel flex items-center gap-4 p-5"><Avatar name={star.nickname || star.first_name} src={star.photo_url} size="lg" /><div className="min-w-0 flex-1"><p className="truncate font-display text-lg font-extrabold">{star.nickname || star.first_name}</p><p className="mt-1 text-sm text-white/55">{star.primary_position} · {star.team_name || 'Sem time'}</p></div><div className="rounded-2xl bg-pitch-500/10 px-4 py-3 text-center"><p className="font-display text-xl font-extrabold text-pitch-400">{star.rating.toFixed(2)}</p><p className="text-xs text-white/55">nota</p></div></div> : <Empty />}
        </section>
        <section><SectionTitle icon={CalendarDays} title="Partidas" description="Fique por dentro dos jogos" to="/partidas" /><div className="panel overflow-hidden">{matches.slice(0, 4).map(m => <div className="border-b border-white/[.07] p-4 last:border-0" key={m.id}><div className="flex items-center justify-between gap-3 text-xs font-bold uppercase tracking-wide text-white/55"><span>{fmtDate(m.starts_at)}</span><span className={m.status === 'LIVE' ? 'text-red-400' : 'text-pitch-400'}>{statusLabel[m.status]}</span></div><p className="mt-2 text-sm font-semibold">{m.title || m.venue || 'Partida semanal'}</p></div>)}{!matches.length && <p className="p-6 text-sm text-white/55">Nenhuma partida cadastrada.</p>}</div></section>
        {feed.length > 0 && <section><SectionTitle icon={Flame} title="Acontecendo" description="Novidades da sua turma" /><div className="panel space-y-4 p-5">{feed.slice(0, 3).map(f => <div key={f.id} className="flex gap-3 text-sm leading-6 text-white/70"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-pitch-500" /><p>{f.message}</p></div>)}</div></section>}
      </div>
    </div>
  </>
}

function Overview({ icon: Icon, label, value }: { icon: typeof Goal; label: string; value: number }) {
  return <div className="panel flex items-center gap-3 p-4 sm:p-5"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-pitch-500/10 text-pitch-400"><Icon size={20} /></span><div><p className="font-display text-xl font-extrabold">{value}</p><p className="text-xs text-white/60">{label}</p></div></div>
}
function SectionTitle({ icon: Icon, title, description, to }: { icon: typeof Goal; title: string; description: string; to?: string }) {
  return <div className="mb-4 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-pitch-500/10 text-pitch-400"><Icon size={18} /></span><div className="min-w-0 flex-1"><h2 className="font-display text-lg font-extrabold">{title}</h2><p className="text-xs text-white/55">{description}</p></div>{to && <Link to={to} className="rounded-lg p-2 text-white/55 transition hover:bg-white/5 hover:text-pitch-400" aria-label={`Ver ${title}`}><ChevronRight size={20} /></Link>}</div>
}
