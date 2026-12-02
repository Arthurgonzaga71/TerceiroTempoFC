import type { CardAttributes, Player } from '@/types'

// Initial values follow the displayed GER until an administrator saves attributes.
export function initialCardAttributes(player: Player): CardAttributes {
  const overall = Math.floor(Math.max(0, Math.min(99, player.card_ger ?? (player.has_rating ? player.rating * 10 : 50))))
  return { player_id: player.id, pace: overall, shooting: overall, passing: overall, dribbling: overall, defending: overall, physical: overall }
}
