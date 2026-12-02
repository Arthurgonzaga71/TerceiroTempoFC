import { ChevronRight, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Player } from '@/types'
import { Avatar, Empty } from './ui'

export default function RankingList({ players, metric = 'goals', suffix = 'gols', limit = 8 }: { players: Player[]; metric?: keyof Player; suffix?: string; limit?: number }) {
  if (!players.length) return <Empty title="Nenhum jogador encontrado" text="Experimente buscar por outro nome." />
  return <div className="panel overflow-hidden">
    {players.slice(0, limit).map((p, i) => <Link to={`/jogadores/${p.id}`} key={p.id} className="ranking-row group">
      <span className={`ranking-position ${i < 3 ? 'ranking-position-top' : ''}`}>{String(players.findIndex(other => other[metric] === p[metric]) + 1).padStart(2, '0')}</span>
      <Avatar name={p.nickname || p.first_name} src={p.photo_url} size="md" />
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-white">{`${p.first_name} ${p.last_name}`.trim()}</p><p className="mt-1 truncate text-xs text-white/55">{p.primary_position} · {p.matches} jogos</p></div>
      <div className="text-right"><p className="font-display text-lg font-extrabold leading-none">{String(p[metric] ?? 0)}</p><p className="mt-1 text-xs text-white/50">{suffix}</p></div>
      {i === 0 ? <Trophy size={17} className="ml-1 shrink-0 text-pitch-400" /> : <ChevronRight size={17} className="ml-1 shrink-0 text-white/25 transition group-hover:text-pitch-400" />}
    </Link>)}
  </div>
}
