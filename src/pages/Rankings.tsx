import { useMemo, useState } from 'react'
import { ChevronDown, Search, Trophy } from 'lucide-react'
import { usePlayers } from '@/hooks/useData'
import { isConfigured } from '@/lib/supabase'
import { Loading, PageTitle, Setup } from '@/components/ui'
import RankingList from '@/components/RankingList'

const cats = [['Gols', 'goals', 'gols'], ['Assistências', 'assists', 'assist.'], ['Cartões amarelos', 'yellow_cards', 'cartões'], ['Cartões azuis', 'blue_cards', 'cartões'], ['Cartões vermelhos', 'red_cards', 'cartões'], ['Craque da partida', 'mvp_count', 'vezes'], ['Melhor zagueiro', 'best_defender', 'vezes'], ['Melhor meia', 'best_midfielder', 'vezes'], ['Melhor atacante', 'best_forward', 'vezes'], ['Melhor goleiro', 'best_goalkeeper', 'vezes']] as const
// Mesmas posições consideradas nas enquetes do bot.
const positionFilters: Record<string, RegExp> = {
  best_defender: /ZAGUEIR|DEFENSOR|DEFENDER|LATERAL/i,
  best_midfielder: /MEIA|VOLANTE|MEIO|MIDFIELD/i,
  best_forward: /ATAC|PONTA|CENTROAVANTE|FORWARD/i,
  best_goalkeeper: /GOLEIR|GOALKEEPER/i,
}

export default function Rankings() {
  const { data = [], isLoading, isError } = usePlayers()
  const [cat, setCat] = useState(0)
  const [q, setQ] = useState('')
  const players = useMemo(() => {
    const metric = cats[cat][1]
    const position = positionFilters[metric]
    const search = q.trim().toLocaleLowerCase('pt-BR')
    return data.filter(p =>
      (!position || position.test(p.primary_position || '')) &&
      `${p.first_name} ${p.last_name} ${p.nickname || ''}`.toLocaleLowerCase('pt-BR').includes(search)
    ).sort((a, b) => Number(b[metric] ?? 0) - Number(a[metric] ?? 0))
  }, [data, q, cat])
  return <><PageTitle eyebrow="Os números contam a história" title="Rankings" />
    {!isConfigured ? <Setup /> : <>
      <div className="section-banner mb-6"><div className="relative z-10"><p className="label text-pitch-400">DESTAQUES DA TURMA</p><h2 className="mt-3 font-display text-2xl font-extrabold">Quem está no topo?</h2><p className="mt-2 max-w-lg text-sm leading-6 text-white/65">Escolha uma categoria e acompanhe o desempenho da galera.</p></div><Trophy className="section-banner-icon" size={120} strokeWidth={1} /></div>
      <div className="mb-5 flex items-center justify-between gap-3"><div><p className="font-display font-extrabold">Categorias</p><p className="mt-1 text-xs text-white/55">Deslize para ver todas</p></div><span className="text-xs text-white/50">{players.length} jogadores</span></div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="flex max-w-full gap-2 overflow-x-auto pb-1 scrollbar-none" aria-label="Categorias de ranking">{cats.slice(0, 6).map((x, i) => <button key={x[0]} onClick={() => setCat(i)} aria-pressed={cat === i} className={'category-pill whitespace-nowrap ' + (cat === i ? 'category-pill-active' : '')}>{x[0]}</button>)}</div>
        <label className="relative block w-full sm:w-56">
          <span className="sr-only">Escolher ranking por posição</span>
          <select className="field appearance-none pr-10" value={cat >= 6 ? String(cat) : ''} onChange={e => { if (e.target.value) setCat(Number(e.target.value)) }}>
            <option value="" disabled>Escolher posição</option>
            {cats.slice(6).map((category, index) => <option key={category[1]} value={String(index + 6)}>{category[0]}</option>)}
          </select>
          <ChevronDown aria-hidden="true" size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-pitch-400" />
        </label>
      </div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4"><div><p className="label">CLASSIFICAÇÃO</p><h2 className="mt-1 font-display text-xl font-extrabold">{cats[cat][0]}</h2></div><label className="relative w-full sm:w-64"><span className="sr-only">Buscar jogador</span><Search className="absolute left-4 top-3.5 text-white/45" size={18} /><input className="field pl-11" placeholder="Buscar jogador" value={q} onChange={e => setQ(e.target.value)} /></label></div>
      {isLoading ? <Loading /> : isError ? <div className="panel p-6 text-sm text-white/70">Não foi possível carregar o ranking. Tente novamente em instantes.</div> : <RankingList players={players} metric={cats[cat][1]} suffix={cats[cat][2]} limit={players.length} />}
    </>}
  </>
}
