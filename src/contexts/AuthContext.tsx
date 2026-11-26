import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { Session } from '@supabase/supabase-js'
import { isConfigured, supabase } from '@/lib/supabase'
import type { Profile } from '@/types'

type AuthValue = {
  session: Session | null
  profile: Profile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<{ message: string; status?: number } | null>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}
export const Auth = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(isConfigured)
  const currentUser = useRef<string | null>(null)
  const qc = useQueryClient()
  const userId = session?.user.id

  useEffect(() => {
    if (!isConfigured) return
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      const nextId = next?.user.id || null
      if (currentUser.current !== nextId) {
        currentUser.current = nextId
        qc.clear()
        setProfile(null)
        setLoading(!!nextId)
      }
      setSession(next)
      if (!nextId) setLoading(false)
    })
    return () => data.subscription.unsubscribe()
  }, [qc])

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle().then(({ data, error }) => {
      if (cancelled) return
      if (error) console.error('Não foi possível carregar o perfil:', error)
      setProfile(data)
      setLoading(false)
    })
    return () => { cancelled = true }
  }, [userId])

  const refreshProfile = useCallback(async () => {
    if (!userId) return
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
    if (error) throw error
    if (currentUser.current === userId) setProfile(data)
  }, [userId])

  return <Auth.Provider value={{
    session, profile, loading, refreshProfile,
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return error ? { message: error.message, status: error.status } : null
    },
    signOut: async () => { await supabase.auth.signOut() },
  }}>{children}</Auth.Provider>
}

export const useAuth = () => {
  const value = useContext(Auth)
  if (!value) throw Error('AuthProvider ausente')
  return value
}
