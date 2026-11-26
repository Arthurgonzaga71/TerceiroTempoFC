import { useState } from 'react'
import { Camera, ChevronDown, LockKeyhole, Save } from 'lucide-react'
import { toast } from 'sonner'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { usePlayers } from '@/hooks/useData'
import { Avatar, PageTitle } from '@/components/ui'

export default function Profile() {
  const { profile, session, refreshProfile } = useAuth()
  const { data: players = [] } = usePlayers()
  const qc = useQueryClient()
  const player = players.find(p => p.id === profile?.player_id)
  const [name, setName] = useState(profile?.full_name || '')
  const [position, setPosition] = useState<string | null>(null)
  const selectedPosition = position ?? player?.primary_position ?? ''
  const [email, setEmail] = useState(session?.user.email || '')
  const [password, setPassword] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const { data: positionRows = [], isLoading: loadingPositions, isError: positionError } = useQuery({
    queryKey: ['positions'],
    queryFn: async () => {
      const { data, error } = await supabase.from('positions').select('name').order('name')
      if (error) throw error
      return data as { name: string }[]
    },
    enabled: !!session,
  })
  const positions = positionRows.map(item => item.name)
  if (selectedPosition && !positions.includes(selectedPosition)) positions.unshift(selectedPosition)
  const { data: month } = useQuery({
    queryKey: ['my-month-stats'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_monthly_stats')
      if (error) throw error
      return data?.[0] || {}
    },
    enabled: !!session,
  })

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    let photo: string | null = null
    if (file && session) {
      const ext = file.name.split('.').pop() || 'webp'
      const path = `${session.user.id}/avatar.${ext}`
      const { error } = await supabase.storage.from('players').upload(path, file, { upsert: true })
      if (error) { setBusy(false); return toast.error(error.message) }
      photo = supabase.storage.from('players').getPublicUrl(path).data.publicUrl
    }
    const { error } = await supabase.rpc('update_my_profile', { full_name_input: name, position_input: selectedPosition, avatar_input: photo })
    if (error) { setBusy(false); return toast.error(error.message) }
    const authUpdate: Record<string, string> = {}
    if (email && email !== session?.user.email) authUpdate.email = email
    if (password) authUpdate.password = password
    if (Object.keys(authUpdate).length) {
      const { error: authError } = await supabase.auth.updateUser(authUpdate)
      if (authError) { setBusy(false); return toast.error(authError.message) }
    }
    await refreshProfile().catch(error => console.error('Não foi possível atualizar o perfil na tela:', error))
    setBusy(false)
    void qc.invalidateQueries({ queryKey: ['players'] })
    toast.success('Perfil atualizado')
  }

  return <><PageTitle eyebrow="Sua conta" title="Meu perfil" /><div className="grid gap-6 lg:grid-cols-[1fr_.7fr]"><form onSubmit={save} className="panel p-6"><div className="mb-6 flex items-center gap-4"><label className="relative cursor-pointer"><Avatar name={name} src={file ? URL.createObjectURL(file) : profile?.avatar_url} size="xl" /><span className="absolute bottom-0 right-0 grid h-8 w-8 place-items-center rounded-full bg-pitch-500 text-pitch-950"><Camera size={15} /></span><input className="hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] || null)} /></label><div><p className="font-bold">Foto do perfil</p><p className="text-sm text-white/35">Toque para alterar</p></div></div><div className="grid gap-3"><input required className="field" placeholder="Nome completo" value={name} onChange={e => setName(e.target.value)} /><label className="relative"><span className="sr-only">Posição</span><select required className="field appearance-none pr-10" value={selectedPosition} onChange={e => setPosition(e.target.value)}><option value="" disabled>{loadingPositions ? 'Carregando posições...' : 'Escolha sua posição'}</option>{positions.map(item => <option key={item} value={item}>{item}</option>)}</select><ChevronDown aria-hidden="true" size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-pitch-400" /></label>{positionError && <p className="text-sm text-red-300">Não foi possível carregar as posições. Tente novamente mais tarde.</p>}<input required type="email" className="field" placeholder="E-mail" value={email} onChange={e => setEmail(e.target.value)} /><label className="relative"><LockKeyhole className="absolute left-4 top-3.5 text-white/25" size={17} /><input type="password" minLength={8} className="field pl-11" placeholder="Nova senha (opcional)" value={password} onChange={e => setPassword(e.target.value)} /></label></div><button disabled={busy} className="btn-primary mt-5"><Save size={16} />{busy ? 'Salvando...' : 'Salvar alterações'}</button></form><section className="panel p-6"><p className="label text-pitch-400">Este mês</p><h2 className="mt-1 font-display text-xl font-extrabold">Meu desempenho</h2><div className="mt-6 grid grid-cols-2 gap-3">{[['Partidas', month?.matches], ['Gols', month?.goals], ['Assistências', month?.assists], ['Craque', month?.mvp_count], ['Defesas', month?.saves], ['Pênaltis', month?.penalties_saved]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-white/[.04] p-4"><p className="font-display text-2xl font-extrabold text-pitch-400">{String(value || 0)}</p><p className="text-xs text-white/35">{label}</p></div>)}</div></section></div></>
}
