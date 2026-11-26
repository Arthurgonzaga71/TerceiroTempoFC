import { Search, Users, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { usePlayers } from '@/hooks/useData'
import { isConfigured } from '@/lib/supabase'
import { Avatar, Empty, Loading, PageTitle, Setup } from '@/components/ui'

export default function Players() {
  const { data = [], isLoading, isError } = usePlayers()
  const [q, setQ] = useState('')
  const shown = data.filter(p => `${p.first_name} ${p.last_name} ${p.nickname || ''} ${p.primary_position || ''}`.toLocaleLowerCase('pt-BR').includes(q.toLocaleLowerCase('pt-BR')))
  return <><PageTitle eyebrow="A galera que faz o jogo" title="Jogadores" />
    {!isConfigured ? <Setup /> : <>
      <div className="section-banner mb-6"><div className="relative z-10"><p className="label text-pitch-400">NOSSO ELENCO</p><h2 className="mt-3 font-display text-2xl font-extrabold">Todo mundo em campo.</h2><p className="mt-2 text-sm leading-6 text-white/65">Conheça os jogadores e acompanhe a trajetória de cada um.</p></div><Users className="section-banner-icon" size={120} strokeWidth={1} /></div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><div><h2 className="font-display text-lg font-extrabold">Elenco</h2><p className="mt-1 text-xs text-white/55">{shown.length} {shown.length === 1 ? 'jogador' : 'jogadores'}</p></div><label className="relative w-full sm:w-72"><span className="sr-only">Buscar jogador</span><Search className="absolute left-4 top-3.5 text-white/45" size={18} /><input className="field pl-11" placeholder="Nome, apelido ou posição" value={q} onChange={e => setQ(e.target.value)} /></label></div>
      {isLoading ? <Loading /> : isError ? <div className="panel p-6 text-sm text-white/70">Não foi possível carregar os jogadores. Tente novamente em instantes.</div> : shown.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{shown.map(p => <Link to={`/jogadores/${p.id}`} key={p.id} className="player-card panel group p-5">
        <div className="flex items-start gap-4"><Avatar name={p.nickname || p.first_name} src={p.photo_url} size="lg" /><div className="min-w-0 flex-1"><p className="font-display text-lg font-extrabold">{`${p.first_name} ${p.last_name}`.trim()}</p>{p.nickname && <p className="text-xs text-white/55">Apelido: {p.nickname}</p>}<p className="mt-1 text-sm text-white/55">{p.primary_position}</p><span className="mt-2 inline-block rounded-md bg-white/5 px-2 py-1 text-xs font-semibold text-white/55">#{p.shirt_number || '—'}</span></div><ChevronRight size={19} className="text-white/30 transition group-hover:text-pitch-400" /></div>
        <div className="mt-5 grid grid-cols-3 border-t border-white/[.08] pt-4"><Mini v={p.matches} l="Jogos" /><Mini v={p.goals} l="Gols" /><Mini v={p.assists} l="Assistências" /></div>
      </Link>)}</div> : <Empty title="Nenhum jogador encontrado" text="Tente buscar por outro nome, apelido ou posição." />}
    </>}
  </>
}
function Mini({ v, l }: { v: number; l: string }) { return <div><p className="font-display text-lg font-extrabold">{v}</p><p className="mt-1 text-xs text-white/55">{l}</p></div> }
