import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient'
import { AUTH_ERROR, classifyError } from './errors'

const AuthContext = createContext(null)

async function loadProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, role, organization_id, organizations(name)')
    .eq('id', userId)
    .maybeSingle()

  if (error) return { profile: null, profileError: classifyError(error) }
  if (!data) {
    return { profile: null, profileError: { kind: AUTH_ERROR.NO_PROFILE, message: 'Profil pengguna belum dibuat di tabel profiles.' } }
  }
  if (!data.organization_id) {
    return { profile: data, profileError: { kind: AUTH_ERROR.NO_ORG, message: 'Profil pengguna belum terhubung ke organisasi.' } }
  }
  return { profile: data, profileError: null }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileError, setProfileError] = useState(null)
  const [loading, setLoading] = useState(Boolean(supabase))

  useEffect(() => {
    if (!supabase) return undefined
    let active = true

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session ?? null)
      if (!data.session) setLoading(false)
    })

    // Callback dibuat sinkron; query database ditunda lewat efek di bawah agar tidak deadlock di supabase-js.
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession ?? null)
      if (!nextSession) {
        setProfile(null)
        setProfileError(null)
        setLoading(false)
      }
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user?.id ?? null
  useEffect(() => {
    if (!supabase || !userId) return undefined
    let active = true
    setLoading(true)
    loadProfile(userId).then(result => {
      if (!active) return
      setProfile(result.profile)
      setProfileError(result.profileError)
      setLoading(false)
    })
    return () => { active = false }
  }, [userId])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
  }, [])

  const value = useMemo(() => ({
    configured: Boolean(supabase),
    session,
    user: session?.user ?? null,
    profile,
    profileError,
    loading,
    displayName: profile?.display_name || session?.user?.email || '',
    roleLabel: profile?.role || '',
    organizationName: profile?.organizations?.name || '',
    signOut,
  }), [session, profile, profileError, loading, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider')
  return ctx
}
