// Prévia local da navegação com dados fictícios; não é incluída no deploy.
import React from 'react'
import ReactDOM from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Auth } from '../src/contexts/AuthContext'
import Layout from '../src/components/Layout'
import Dashboard from '../src/pages/Dashboard'
import { supabase } from '../src/lib/supabase'
import '../src/index.css'

const channel = { on: () => channel, subscribe: () => channel }
supabase.channel = (() => channel) as unknown as typeof supabase.channel
const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } })
client.setQueryData(['players'], [
  { id: 'p1', first_name: 'Arthur', last_name: 'Gonzaga', nickname: null, primary_position: 'Volante', rating: 4.96, goals: 4, assists: 1, matches: 0, active: true },
  { id: 'p2', first_name: 'Felipe', last_name: 'Haendel', nickname: null, primary_position: 'Atacante', rating: 5, goals: 4, assists: 4, matches: 0, active: true },
])
client.setQueryData(['matches'], [{ id: 'm1', starts_at: '2026-11-30T23:00:00Z', status: 'SCHEDULED', title: 'Partida semanal', venue: null }])
client.setQueryData(['feed'], [])
const auth = {
  session: null,
  profile: { id: 'test', full_name: 'Jogador de exemplo', role: 'ADMIN' as const, organization_id: null, player_id: null, avatar_url: null },
  loading: false,
  signIn: async () => null,
  signOut: async () => {},
  refreshProfile: async () => {},
}
ReactDOM.createRoot(document.getElementById('root')!).render(<QueryClientProvider client={client}><Auth.Provider value={auth}><MemoryRouter initialEntries={['/app']}><Routes><Route element={<Layout />}><Route path="/app" element={<Dashboard />} /></Route></Routes></MemoryRouter></Auth.Provider></QueryClientProvider>)
