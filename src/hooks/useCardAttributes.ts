import { useQuery } from '@tanstack/react-query'
import { isConfigured, supabase } from '@/lib/supabase'
import type { CardAttributes } from '@/types'

export function useCardAttributes() {
  return useQuery({ queryKey: ['card-attributes'], enabled: isConfigured, queryFn: async () => {
    const { data, error } = await supabase.from('player_card_attributes').select('player_id,pace,shooting,passing,dribbling,defending,physical')
    if (error) throw error
    return data as CardAttributes[]
  } })
}
