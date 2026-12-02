import { LayoutGrid, List, Search, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { usePlayers } from '@/hooks/useData'
import { isConfigured } from '@/lib/supabase'
import { Avatar, Empty, Loading, PageTitle, Setup } from '@/components/ui'
import PlayerCard from '@/components/PlayerCard'
import { useCardAttributes } from '@/hooks/useCardAttributes'
import { initialCardAttributes } from '@/utils/cardAttributes'
import type { Player } from '@/types'

const normalize = (value: string) => value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const fullName = (p: Player) => `${p.first_name} ${p.last_name}`.trim()
const ger = (p: Player) => Math.floor(Math.max(0, Math.min(99, p.card_ger ?? (p.has_rating ? p.rating * 10 : 50))))
const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' })

export default function Players() {
  const { data = [], isLoading, isError } = usePlayers()
  const { data: attributes = [], isError: attributesError, isLoading: attributesLoading } = useCardAttributes()
  const [q, setQ] = useState('')
  const [position, setPosition] = useState('')
  const [sort, setSort] = useState('name')
  const [view, setView] = useState<'cards' | 'list'>('cards')
  const positions = [...new Set(data.map(p => p.primary_position).filter(Boolean))].sort(collator.compare)
  const savedAttributes = new Map(attributes.map(a => [a.player_id, a]))
  const shown = data.filter(p => (!position || p.primary_position === position) && normalize(`${fullName(p)} ${p.nickname || ''} ${p.primary_position || ''}`).includes(normalize(q.trim())))
    .sort((a, b) => {
      const value = (p: Player) => sort === 'ger' ? ger(p) : sort === 'goals' ? p.goals : sort === 'assists' ? p.assists : sort === 'matches' ? p.matches : 0
      return (sort === 'name' ? 0 : (value(b) || 0) - (value(a) || 0)) || collator.compare(fullName(a), fullName(b))
    })
  const initialAvailable = !attributesError && !attributesLoading
  return <><PageTitle eyebrow="A galera que faz o jogo" title="Jogadores" />
    {!isConfigured ? <Setup /> : <>
      <div className="section-banner mb-6"><div className="relative z-10"><p className="label text-pitch-400">NOSSO ELENCO</p><h2 className="mt-3 font-display text-2xl font-extrabold">Todo mundo em campo.</h2><p className="mt-2 text-sm leading-6 text-white/65">Conheça os jogadores e acompanhe a trajetória de cada um.</p></div><Users className="section-banner-icon" size={120} strokeWidth={1} /></div>
      <div className="mb-5"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-display text-lg font-extrabold">Elenco</h2><p className="mt-1 text-xs text-white/55">{shown.length} {shown.length === 1 ? 'jogador' : 'jogadores'}</p></div><div className="flex rounded-xl border border-white/10 bg-white/5" aria-label="Visualização"><button type="button" aria-label="Visualizar cards" aria-pressed={view === 'cards'} onClick={() => setView('cards')} className={`rounded-lg p-2 ${view === 'cards' ? 'bg-pitch-400 text-black' : 'text-white/60'}`}><LayoutGrid size={18} /></button><button type="button" aria-label="Visualizar lista" aria-pressed={view === 'list'} onClick={() => setView('list')} className={`rounded-lg p-2 ${view === 'list' ? 'bg-pitch-400 text-black' : 'text-white/60'}`}><List size={18} /></button></div></div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]"><label className="relative"><span className="sr-only">Buscar jogador</span><Search className="absolute left-4 top-3.5 text-white/45" size={18} /><input className="field pl-11" placeholder="Nome, apelido ou posição" value={q} onChange={e => setQ(e.target.value)} /></label><label><span className="sr-only">Filtrar por posição</span><select className="field" value={position} onChange={e => setPosition(e.target.value)}><option value="">Todas as posições</option>{positions.map(p => <option key={p} value={p}>{p}</option>)}</select></label><label><span className="sr-only">Ordenar jogadores</span><select className="field" value={sort} onChange={e => setSort(e.target.value)}><option value="name">Ordenar por nome</option><option value="ger">Maior GER</option><option value="goals">Mais gols</option><option value="assists">Mais assistências</option><option value="matches">Mais partidas</option></select></label></div>
      </div>
      {attributesError && <p className="mb-4 text-sm text-red-300">Não foi possível carregar os atributos dos jogadores.</p>}
      {isLoading ? <Loading /> : isError ? <div className="panel p-6 text-sm text-white/70">Não foi possível carregar os jogadores. Tente novamente em instantes.</div> : shown.length ? <>
        {initialAvailable && shown.some(p => !savedAttributes.has(p.id)) && <p className="mb-4 text-xs leading-5 text-white/55">Atributos iniciais acompanham o GER até serem ajustados por um administrador.</p>}
        {view === 'cards' ? <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">{shown.map(p => <Link to={`/jogadores/${p.id}`} key={p.id} className="transition hover:-translate-y-1"><PlayerCard player={p} attributes={savedAttributes.get(p.id) ?? (initialAvailable ? initialCardAttributes(p) : undefined)} isInitial={initialAvailable && !savedAttributes.has(p.id)} /></Link>)}</div> : <div className="panel divide-y divide-white/10 overflow-hidden">{shown.map(p => <Link key={p.id} to={`/jogadores/${p.id}`} className="flex items-center gap-3 p-4 transition hover:bg-white/5"><Avatar name={fullName(p)} src={p.photo_url} /><div className="min-w-0 flex-1"><p className="font-bold text-white">{p.nickname?.trim() || fullName(p)}</p>{p.nickname && <p className="text-xs text-white/50">{fullName(p)}</p>}<p className="mt-1 text-xs text-white/50">{p.primary_position || 'Posição não informada'} · {p.goals || 0} gols · {p.assists || 0} assistências · {p.matches || 0} partidas</p></div><div className="text-right text-pitch-400"><strong className="text-xl">{ger(p)}</strong><p className="text-[10px] font-bold">GER</p></div></Link>)}</div>}
      </> : <Empty title="Nenhum jogador encontrado" text="Tente buscar por outro nome, apelido ou posição." />}
    </>}
  </>
}
