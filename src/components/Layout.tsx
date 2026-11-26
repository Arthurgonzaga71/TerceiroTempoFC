import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { BarChart3, CalendarDays, LayoutDashboard, LogOut, Menu, Shield, Star, UserCog, UserRound, Users, X, Zap, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { isConfigured, supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Avatar } from './ui'
import { cn } from '@/lib/utils'
import NotificationButton from './NotificationButton'

const links: [string, string, LucideIcon][] = [
  ['/app', 'Visão geral', LayoutDashboard], ['/rankings', 'Rankings', BarChart3],
  ['/jogadores', 'Jogadores', Users], ['/partidas', 'Partidas', CalendarDays],
  ['/hall-da-fama', 'Hall da fama', Star], ['/comparar', 'Comparar', Zap],
  ['/perfil', 'Meu perfil', UserRound],
]

export default function Layout() {
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState<'black' | 'yellow'>(() => localStorage.getItem('terceiro-tempo-theme') === 'yellow' ? 'yellow' : 'black')
  const { profile, signOut } = useAuth()
  const location = useLocation()
  const queryClient = useQueryClient()
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('terceiro-tempo-theme', theme)
  }, [theme])
  useEffect(() => {
    if (!isConfigured) return
    const refreshMatches = () => { void queryClient.invalidateQueries({ queryKey: ['matches'] }) }
    const channel = supabase.channel('app-match-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, () => { void queryClient.invalidateQueries({ queryKey: ['players'] }) })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ranking_counters' }, () => { void queryClient.invalidateQueries({ queryKey: ['players'] }) })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, refreshMatches)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'match_attendance' }, () => { void queryClient.invalidateQueries({ queryKey: ['attendance'] }); refreshMatches() })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'match_guests' }, () => { void queryClient.invalidateQueries({ queryKey: ['guests'] }); refreshMatches() })
      .subscribe(status => {
        if (status === 'SUBSCRIBED') {
          refreshMatches()
          void queryClient.invalidateQueries({ queryKey: ['players'] })
          void queryClient.invalidateQueries({ queryKey: ['attendance'] })
          void queryClient.invalidateQueries({ queryKey: ['guests'] })
        }
      })
    return () => { void supabase.removeChannel(channel) }
  }, [queryClient])
  const navigation = (to: string, label: string, Icon: LucideIcon) => (
    <NavLink key={to} to={to} end onClick={() => setOpen(false)}
      className={({ isActive }) => cn('side-link', isActive && 'side-link-active')}>
      <Icon size={19} strokeWidth={1.8} /><span>{label}</span>
    </NavLink>
  )
  return <div className="app-shell min-h-screen">
    <header className="mobile-header fixed inset-x-0 top-0 z-40 flex items-center justify-between px-4 lg:hidden">
      <Logo /><div className="flex items-center gap-2"><NotificationButton />
        <button className="menu-toggle" onClick={() => setOpen(!open)} aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} aria-controls="app-navigation">{open ? <X size={20} /> : <Menu size={20} />}<span>Menu</span></button>
      </div>
    </header>
    {open && <button aria-label="Fechar menu" className="fixed inset-0 z-20 bg-black/70 lg:hidden" onClick={() => setOpen(false)} />}
    <aside id="app-navigation" className={cn('app-sidebar fixed inset-y-0 left-0 z-30 flex w-[260px] flex-col px-4 pb-5 pt-6 transition-transform lg:translate-x-0', open ? 'translate-x-0' : '-translate-x-full')}>
      <div className="px-3"><Logo /></div>
      <div className="mt-10 flex-1 overflow-y-auto">
        <p className="sidebar-heading">MENU PRINCIPAL</p>
        <nav className="mt-3 space-y-1" aria-label="Navegação principal">
          {links.map(([to, label, Icon]) => navigation(to, label, Icon))}
          {profile?.role === 'ADMIN' && <><p className="sidebar-heading !mb-3 !mt-7">ADMINISTRAÇÃO</p>{navigation('/admin', 'Administração', Shield)}{navigation('/admin/usuarios', 'Usuários', UserCog)}</>}
        </nav>
      </div>
      <div className="theme-picker mb-3"><span className="text-xs font-bold text-white/60">Cor do aplicativo</span><div className="flex gap-1"><button type="button" aria-pressed={theme === 'black'} onClick={() => setTheme('black')} className={cn('theme-option', theme === 'black' && 'theme-option-active')}>Preto</button><button type="button" aria-pressed={theme === 'yellow'} onClick={() => setTheme('yellow')} className={cn('theme-option', theme === 'yellow' && 'theme-option-active')}>Amarelo</button></div></div>
      <div className="sidebar-profile mt-5">
        {profile ? <div className="flex items-center gap-3"><Avatar name={profile.full_name} src={profile.avatar_url} size="sm" /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{profile.full_name}</p><p className="mt-0.5 text-xs text-white/50">{profile.role === 'ADMIN' ? 'Administrador' : 'Jogador'}</p></div><button onClick={signOut} aria-label="Sair" className="rounded-lg p-2 text-white/50 transition hover:bg-white/10 hover:text-white"><LogOut size={17} /></button></div> : <p className="text-sm text-white/50">Modo público</p>}
      </div>
    </aside>
    <main className="app-main lg:ml-[260px]"><div key={location.pathname} className="mx-auto max-w-[1440px] px-4 py-7 sm:px-6 lg:px-10 lg:py-10"><Outlet /></div></main>
    <nav className="mobile-bottom-nav lg:hidden" aria-label="Navegação rápida">
      {[links[0], links[1], links[3], links[2]].map(([to, label, Icon]) => <NavLink key={to} to={to} end onClick={() => setOpen(false)} className={({ isActive }) => cn('mobile-bottom-link', isActive && 'mobile-bottom-link-active')}><Icon size={20} /><span>{to === '/app' ? 'Início' : label}</span></NavLink>)}
      <button className={cn('mobile-bottom-link', open && 'mobile-bottom-link-active')} aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} aria-controls="app-navigation" onClick={() => setOpen(value => !value)}><Menu size={20} /><span>Menu</span></button>
    </nav>
  </div>
}

function Logo() {
  return <div className="flex items-center gap-3"><img src="/terceiro-tempo-logo.png" alt="Escudo Terceiro Tempo FC" className="h-12 w-12 object-contain" /><div><p className="font-display text-lg font-extrabold leading-none tracking-tight">Terceiro <span className="text-pitch-400">Tempo</span></p><p className="mt-1.5 text-[10px] font-bold uppercase tracking-[.16em] text-white/45">Futebol e resenha</p></div></div>
}
