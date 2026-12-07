import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

// Owner sign-in via Supabase Auth (email + password). Public sign-ups are
// switched off in Supabase, so the only account that can sign in is the owner.
// Showing edit controls is just convenience: the database's Row Level Security
// is what actually stops anyone else from changing content.

const AuthContext = createContext(null)

function friendlyError(error) {
  // Keep the real cause in the console; the user sees a plain-language message.
  console.error('[auth]', error)
  if (!error) return 'Something went wrong. Please try again.'
  if (error.status === 429) return 'Too many attempts. Please wait a minute and try again.'
  if (error.code === 'email_not_confirmed' || /email not confirmed/i.test(error.message))
    return "This account hasn't been confirmed yet. Confirm it in Supabase (Authentication → Users)."
  if (error.status === 400 || /invalid login credentials/i.test(error.message)) return 'Incorrect email or password.'
  if (/fetch|network/i.test(error.message)) return 'Could not reach the server. Check your connection and try again.'
  return 'Sign-in failed. Please try again.'
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(!isSupabaseConfigured)
  const [editMode, setEditMode] = useState(false)

  useEffect(() => {
    // Remove the old placeholder-login flag from earlier front-end-only versions.
    sessionStorage.removeItem('weixin-owner-session')
    if (!supabase) return undefined

    let alive = true
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (alive) setSession(data.session)
      })
      .catch((err) => {
        // Treat as signed out; visitors can still browse, and the owner can sign in again.
        console.error('[auth] Could not restore the session:', err)
      })
      .finally(() => {
        if (alive) setReady(true)
      })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      if (!newSession) setEditMode(false)
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [])

  const login = useCallback(async (email, password) => {
    if (!supabase) throw new Error("Sign-in isn't set up on this site yet.")
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email address.')
    if (!password) throw new Error('Enter your password.')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error(friendlyError(error))
    setEditMode(true)
  }, [])

  const logout = useCallback(async () => {
    setEditMode(false)
    if (supabase) {
      try {
        await supabase.auth.signOut()
      } catch (err) {
        // The server couldn't be told (e.g. offline); still forget the session in this browser.
        console.error('[auth] Sign-out request failed; clearing the local session:', err)
        await supabase.auth.signOut({ scope: 'local' }).catch((e) => console.error('[auth] Local sign-out failed:', e))
      }
    }
    setSession(null)
  }, [])

  const isOwner = Boolean(session)
  const value = useMemo(
    () => ({
      ready,
      configured: isSupabaseConfigured,
      isOwner,
      user: session?.user ?? null,
      // Edit controls only ever show for a signed-in owner with edit mode on (A-2, A-3).
      editing: isOwner && editMode,
      editMode,
      setEditMode,
      login,
      logout,
    }),
    [ready, isOwner, session, editMode, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
