import { useState } from 'react'
import { clubCrest } from '@/lib/brazilianClubs'
import { initials } from '@/lib/utils'
import type { CardAttributes, Player } from '@/types'

export default function PlayerCard({ player, attributes, isInitial = false }: { player: Player; attributes?: CardAttributes; isInitial?: boolean }) {
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null)
  const [failedCrest, setFailedCrest] = useState<string | null>(null)
  const fullName = `${player.first_name} ${player.last_name}`.trim()
  const name = player.nickname?.trim() || fullName
  const crest = clubCrest(player.club_name, player.club_crest_url)
  const overall = Math.floor(Math.max(0, Math.min(99, player.card_ger ?? (player.has_rating ? player.rating * 10 : 50))))
  const position = ({ Goleiro: 'GOL', Zagueiro: 'ZAG', Meia: 'MEI', Atacante: 'ATA' } as Record<string, string>)[player.primary_position] || player.primary_position || '—'
  const stats = attributes && [['RIT', attributes.pace], ['DRI', attributes.dribbling], ['CHU', attributes.shooting], ['DEF', attributes.defending], ['PAS', attributes.passing], ['FÍS', attributes.physical]] as const
  return <div className="fut-card" aria-label={`${name}, GER ${overall}`}>
    <div className="fut-card-inner">
      <div className="fut-card-top">
        <div className="fut-card-identity"><strong>{overall}</strong><span>{position}</span><small>GER</small>
          {crest && failedCrest !== crest ? <img className="fut-card-crest" src={crest} alt={`Escudo ${player.club_name || 'do clube'}`} onError={() => setFailedCrest(crest)} /> : player.club_name ? <div className="fut-card-crest-fallback" title={player.club_name} aria-label={`Clube: ${player.club_name}`}>{initials(player.club_name)}</div> : null}
        </div>
        {player.photo_url && failedPhoto !== player.photo_url ? <img className="fut-card-photo" src={player.photo_url} alt={`Foto de ${fullName}`} onError={() => setFailedPhoto(player.photo_url)} /> : <div className="fut-card-placeholder" aria-hidden="true">{initials(name)}</div>}
      </div>
      <div className="fut-card-name" title={fullName} style={name.length > 22 ? { fontSize: 'clamp(.7rem, 5cqw, 1.05rem)' } : undefined}>{name}</div>
      {stats ? <div className="fut-card-stats">{stats.map(([label, value]) => <div key={label}><b>{value}</b><span>{label}</span></div>)}</div> : <div className="fut-card-stats-unavailable">Atributos indisponíveis</div>}
      {isInitial && <div className="fut-card-initial">Atributos iniciais</div>}
    </div>
  </div>
}
