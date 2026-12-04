import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      if (!newSession) setProfile(null)
    })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session?.user) return
    let cancelled = false
    supabase
      .from('profiles')
      .select('id, full_name, email, phone, role, default_region, default_city, default_address, default_delivery_notes')
      .eq('id', session.user.id)
      .single()
      .then(({ data }) => {
        if (!cancelled) setProfile(data)
      })
    return () => { cancelled = true }
  }, [session?.user?.id])

  const signIn = (email, password) =>
    supabase.auth.signInWithPassword({ email, password })

  const signUp = ({ email, password, fullName, phone }) =>
    supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, phone } },
    })

  const signOut = () => {
    // Mark this as a deliberate sign-out so the route guards send the user to
    // the home page. Automatic logouts (expired sessions) skip the flag and
    // keep the return-to-previous-page behaviour after re-login.
    sessionStorage.setItem('matonya:manual-signout', '1')
    return supabase.auth.signOut()
  }

  const value = {
    session,
    user: session?.user || null,
    profile,
    isAdmin: profile?.role === 'admin',
    loading,
    signIn,
    signUp,
    signOut,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
