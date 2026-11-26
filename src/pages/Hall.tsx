import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Camera, Crown, Goal, HandHelping, Star } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/contexts/AuthContext'
import { useMatches, usePlayers } from '@/hooks/useData'
import { isConfigured, supabase } from '@/lib/supabase'
import { fmtDate } from '@/lib/utils'
import { PageTitle, Setup } from '@/components/ui'

type HallPhoto = { id: string; match_id: string; kind: 'MATCH' | 'TEAM_OF_WEEK'; title: string; image_path: string; created_at: string }

export default function Hall() {
  const { profile } = useAuth()
  const { data: players = [] } = usePlayers()
  const { data: matches = [] } = useMatches()
  const qc = useQueryClient()
  const [matchId, setMatchId] = useState('')
  const [kind, setKind] = useState<'MATCH' | 'TEAM_OF_WEEK'>('TEAM_OF_WEEK')
  const [title, setTitle] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const { data: photos = [], isLoading, isError } = useQuery({
    queryKey: ['hall-photos', profile?.organization_id],
    queryFn: async () => {
      const { data, error } = await supabase.from('hall_photos').select('id,match_id,kind,title,image_path,created_at').order('created_at', { ascending: false })
      if (error) throw error
      return data as HallPhoto[]
    },
    enabled: isConfigured && !!profile?.organization_id,
  })
  const best = (key: keyof typeof players[number]) => players.filter(player => Number(player[key] ?? 0) > 0).sort((a, b) => Number(b[key] ?? 0) - Number(a[key] ?? 0))[0]
  const cards = [['Maior artilheiro', best('goals'), Goal, 'goals'], ['Maior garçom', best('assists'), HandHelping, 'assists'], ['Mais vezes craque', best('mvp_count'), Crown, 'mvp_count'], ['Maior nota', best('rating'), Star, 'rating']] as const

  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    if (!file || !matchId || !profile?.organization_id || busy) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) return toast.error('Escolha uma imagem JPG, PNG ou WebP de até 10 MB.')
    setBusy(true)
    const path = `${profile.organization_id}/${crypto.randomUUID()}.${file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'}`
    const { error: uploadError } = await supabase.storage.from('hall-photos').upload(path, file, { contentType: file.type })
    if (uploadError) { setBusy(false); return toast.error(uploadError.message) }
    const { error } = await supabase.from('hall_photos').insert({ organization_id: profile.organization_id, match_id: matchId, kind, title: title.trim() || (kind === 'TEAM_OF_WEEK' ? 'Time da semana' : 'Foto da partida'), image_path: path })
    if (error) { await supabase.storage.from('hall-photos').remove([path]); setBusy(false); return toast.error(error.message) }
    setBusy(false); setFile(null); setTitle(''); setMatchId(''); form.reset()
    void qc.invalidateQueries({ queryKey: ['hall-photos'] })
    toast.success('Foto adicionada ao Hall da Fama')
  }

  return <><PageTitle eyebrow="Memórias e conquistas" title="Hall da Fama" />{!isConfigured ? <Setup /> : <>
    <div className="section-banner mb-7"><p className="label text-pitch-400">A HISTÓRIA DA NOSSA TURMA</p><h2 className="mt-3 font-display text-2xl font-extrabold">Momentos que ficam.</h2><p className="mt-2 text-sm text-white/65">Os jogos, o time da semana e os destaques dentro de campo.</p></div>
    <h2 className="mb-4 font-display text-xl font-extrabold">Nossos recordes</h2>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([title, player, Icon, key]) => <div className="panel p-5" key={title}><Icon className="mb-4 text-pitch-400" size={22} /><p className="label">{title}</p><p className="mt-2 font-display text-lg font-extrabold">{player ? `${player.first_name} ${player.last_name}`.trim() : '—'}</p><p className="mt-1 text-sm text-white/55">{player ? String(player[key]) : 'Aguardando dados'}</p></div>)}</div>
    <div className="mb-4 mt-9"><h2 className="font-display text-xl font-extrabold">Fotos e time da semana</h2><p className="mt-1 text-sm text-white/55">Registros escolhidos pela administração.</p></div>
    {profile?.role === 'ADMIN' && <form onSubmit={upload} className="panel mb-6 grid gap-3 p-5 sm:grid-cols-2">
      <label className="text-sm text-white/70">Partida<select className="field mt-2" required value={matchId} onChange={e => setMatchId(e.target.value)}><option value="">Selecione a partida</option>{matches.map(match => <option key={match.id} value={match.id}>{fmtDate(match.starts_at)} · {match.title || 'Partida'}</option>)}</select></label>
      <label className="text-sm text-white/70">Tipo de foto<select className="field mt-2" value={kind} onChange={e => setKind(e.target.value as typeof kind)}><option value="TEAM_OF_WEEK">Time da semana</option><option value="MATCH">Foto da partida</option></select></label>
      <label className="text-sm text-white/70">Legenda (opcional)<input className="field mt-2" value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex.: Time amarelo" maxLength={100} /></label>
      <label className="text-sm text-white/70">Foto<input className="field mt-2" type="file" accept="image/jpeg,image/png,image/webp" required onChange={e => setFile(e.target.files?.[0] || null)} /></label>
      <button className="btn-primary sm:col-span-2" disabled={busy || !file || !matchId}><Camera size={17} />{busy ? 'Enviando...' : 'Adicionar foto'}</button>
    </form>}
    {isLoading ? <p className="text-sm text-white/55">Carregando fotos...</p> : isError ? <p className="panel p-5 text-sm text-white/65">Não foi possível carregar as fotos. Verifique a configuração do Hall da Fama.</p> : photos.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{photos.map(photo => { const match = matches.find(item => item.id === photo.match_id); return <article className="panel overflow-hidden" key={photo.id}><img src={supabase.storage.from('hall-photos').getPublicUrl(photo.image_path).data.publicUrl} alt={photo.title} className="aspect-[4/3] w-full object-cover" loading="lazy" /><div className="p-4"><p className="label">{photo.kind === 'TEAM_OF_WEEK' ? 'Time da semana' : 'Partida'}</p><h3 className="mt-2 font-display font-extrabold">{photo.title}</h3>{match && <p className="mt-1 text-sm text-white/55">{fmtDate(match.starts_at)}</p>}</div></article> })}</div> : <div className="panel p-8 text-center text-sm text-white/55">Ainda não há fotos. Os registros das partidas aparecerão aqui.</div>}
  </>}</>
}
