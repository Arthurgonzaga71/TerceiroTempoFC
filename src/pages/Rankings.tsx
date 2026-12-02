import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { usePlayers } from '@/hooks/useData'
import { useAuth } from '@/contexts/AuthContext'
import { isConfigured } from '@/lib/supabase'
import { Avatar, Empty, Loading, PageTitle, Setup } from '@/components/ui'
import { matchesPlayerSearch } from '@/utils/playerSearch'
import type { Player } from '@/types'

const categories = [['Gols','goals','gols'],['Assistências','assists','assistências'],['Craque','mvp_count','vezes'],['GER','card_ger','GER'],['Partidas','matches','partidas'],['Cartões amarelos','yellow_cards','cartões'],['Cartões azuis','blue_cards','cartões'],['Cartões vermelhos','red_cards','cartões'],['Melhor zagueiro','best_defender','vezes'],['Melhor meia','best_midfielder','vezes'],['Melhor atacante','best_forward','vezes'],['Melhor goleiro','best_goalkeeper','vezes']] as const
const positionFilters: Record<string, RegExp> = { best_defender:/ZAGUEIR|DEFENSOR|DEFENDER|LATERAL/i, best_midfielder:/MEIA|VOLANTE|MEIO|MIDFIELD/i, best_forward:/ATAC|PONTA|CENTROAVANTE|FORWARD/i, best_goalkeeper:/GOLEIR|GOALKEEPER/i }
const name = (p: Player) => `${p.first_name} ${p.last_name}`.trim()

export default function Rankings() {
  const { data = [], isLoading, isError, refetch, isRefetchError } = usePlayers()
  const { profile } = useAuth()
  const [cat, setCat] = useState(0), [q, setQ] = useState('')
  const metric = categories[cat][1]
  const ranked = useMemo(() => {
    const pos = positionFilters[metric]
    const sorted = data.filter(p => !pos || pos.test(p.primary_position || '')).filter(p => p[metric] != null).sort((a,b) => Number(b[metric]) - Number(a[metric]) || name(a).localeCompare(name(b), 'pt-BR'))
    return sorted.map((player, index) => ({ player, rank: sorted.findIndex(other => Number(other[metric]) === Number(player[metric])) + 1 }))
  }, [data, metric])
  const shown = ranked.filter(({player}) => matchesPlayerSearch(player, q))
  const own = ranked.find(row => row.player.id === profile?.player_id)
  const score = (p: Player) => metric === 'card_ger' ? Number(p[metric]).toLocaleString('pt-BR', {maximumFractionDigits:2}) : String(p[metric])
  return <><PageTitle eyebrow="Os números contam a história" title="Rankings" />{!isConfigured ? <Setup /> : <>
    <div className="mb-5"><h2 className="font-display text-xl font-extrabold">Classificação do elenco</h2><p className="mt-1 text-sm text-white/60">Histórico completo registrado · GER atual · somente jogadores ativos</p></div>
    <div className="mb-5 flex gap-2 overflow-x-auto pb-2" aria-label="Categorias de ranking">{categories.map(([label],i) => <button type="button" key={label} onClick={() => setCat(i)} aria-pressed={cat===i} className={'category-pill whitespace-nowrap '+(cat===i?'category-pill-active':'')}>{label}</button>)}</div>
    {isRefetchError && <p className="mb-4 text-sm text-amber-300">Não foi possível atualizar; os dados exibidos podem estar desatualizados. <button onClick={() => void refetch()} className="underline">Tentar novamente</button></p>}
    {isLoading ? <Loading /> : isError ? <div className="panel p-6">Não foi possível carregar o ranking. <button className="underline" onClick={() => void refetch()}>Tentar novamente</button></div> : <>
      {own && <Link to={`/jogadores/${own.player.id}`} className="panel mb-5 flex items-center gap-4 border border-pitch-400/30 p-4"><span className="text-pitch-400 font-extrabold">{own.rank}º</span><div className="flex-1"><p className="font-bold">Sua posição</p><p className="text-xs text-white/60">{categories[cat][0]} · {score(own.player)} {categories[cat][2]}</p></div><Avatar name={name(own.player)} src={own.player.photo_url} /></Link>}
      {!q && ranked.length > 0 && <div className="mb-6 grid gap-3 sm:grid-cols-3">{ranked.slice(0,3).map(({player,rank}) => <Link key={player.id} to={`/jogadores/${player.id}`} className="panel flex items-center gap-3 border border-pitch-400/20 p-4"><span className="font-display text-xl font-extrabold text-pitch-400">{rank}º</span><Avatar name={name(player)} src={player.photo_url} /><div className="min-w-0 flex-1"><p className="break-words font-bold">{name(player)}</p><p className="text-sm text-white/60">{score(player)} {categories[cat][2]}</p></div></Link>)}</div>}
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="label">CLASSIFICAÇÃO</p><h2 className="mt-1 font-display text-lg font-extrabold">{categories[cat][0]}</h2></div><label className="relative w-full sm:w-64"><span className="sr-only">Buscar jogador</span><Search className="absolute left-4 top-3.5 text-white/45" size={18}/><input className="field pl-11" placeholder="Buscar jogador" value={q} onChange={e => setQ(e.target.value)}/></label></div>
      {shown.length ? <div className="panel overflow-hidden">{shown.map(({player,rank}) => <Link to={`/jogadores/${player.id}`} key={player.id} className={`ranking-row ${player.id===profile?.player_id?'bg-pitch-400/10':''}`}><span className={`ranking-position ${rank<=3?'ranking-position-top':''}`}>{rank}º</span><Avatar name={name(player)} src={player.photo_url}/><div className="min-w-0 flex-1"><p className="break-words text-sm font-bold">{name(player)} {player.id===profile?.player_id && <span className="text-pitch-400">· Você</span>}</p><p className="mt-1 text-xs text-white/60">{player.primary_position || 'Posição não informada'}</p></div><div className="text-right"><strong>{score(player)}</strong><p className="text-xs text-white/60">{categories[cat][2]}</p></div></Link>)}</div> : <Empty title="Nenhum jogador encontrado" text="Tente outra busca ou categoria." />}
    </>}
  </>}</>
}
