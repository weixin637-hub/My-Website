import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { db, isSupabaseConfigured, supabase } from '../services/supabase'
import { friendlyAuthError } from '../services/errors'
import { MESSAGES, isEmail } from '../utils/validation'

// Owner sign-in via Supabase Auth: email + password, then (once set up) a
// 6-digit code from an authenticator app ("two-step login", TOTP MFA).
// Public sign-ups are switched off in Supabase, so the only account that can
// sign in is the owner. Showing edit controls is just convenience: the
// database's Row Level Security is what actually stops anyone else from
// changing content, and supabase/04_require_two_step_login.sql makes it
// require the code as well.

const AuthContext = createContext(null)

/**
 * Ask the database whether the signed-in account is the site owner, using the
 * same is_site_owner() rule that protects every write (supabase/02_security.sql,
 * tightened by 04_require_two_step_login.sql), so the rule lives in one place.
 * @returns {Promise<boolean>}
 */
async function checkIsOwner() {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('is_site_owner')
  if (error) {
    console.error('[auth] Owner check failed:', error)
    return false
  }
  return data === true
}

/**
 * Two-step login state of the signed-in account.
 * @returns {Promise<{ enabled: boolean, factorId: string | null, needsCode: boolean }>}
 */
async function getTwoStepStatus() {
  if (!supabase) return { enabled: false, factorId: null, needsCode: false }
  const [aal, factors] = await Promise.all([supabase.auth.mfa.getAuthenticatorAssuranceLevel(), supabase.auth.mfa.listFactors()])
  if (aal.error) throw new Error(friendlyAuthError(aal.error))
  if (factors.error) throw new Error(friendlyAuthError(factors.error))
  const verified = factors.data.all.find((f) => f.factor_type === 'totp' && f.status === 'verified') ?? null
  return {
    enabled: Boolean(verified),
    factorId: verified?.id ?? null,
    // Password accepted, but this account also needs its authenticator code.
    needsCode: aal.data.nextLevel === 'aal2' && aal.data.currentLevel !== 'aal2',
  }
}

const cleanCode = (code) => String(code ?? '').replace(/\D/g, '')

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(!isSupabaseConfigured)
  const [editMode, setEditMode] = useState(false)
  /** Account ID the database confirmed as the owner (null = not confirmed). */
  const [ownerId, setOwnerId] = useState(null)

  useEffect(() => {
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

  // Whenever the signed-in session changes (a new account, or the same account
  // after entering its code), confirm with the database that it is the owner.
  const userId = session?.user?.id ?? null
  const accessToken = session?.access_token ?? null
  useEffect(() => {
    if (!userId) {
      setOwnerId(null)
      return undefined
    }
    let alive = true
    checkIsOwner()
      .then((ok) => {
        if (alive) setOwnerId(ok ? userId : null)
      })
      .catch((err) => console.error('[auth] Owner check failed:', err))
    return () => {
      alive = false
    }
  }, [userId, accessToken])

  /** Last step of signing in: only the owner may use edit mode; anyone else is signed out again. */
  const finishSignIn = useCallback(async () => {
    const { data } = await db().auth.getUser()
    if (!(await checkIsOwner())) {
      await db().auth.signOut().catch((e) => console.error('[auth] Sign-out after failed owner check failed:', e))
      throw new Error("This account isn't allowed to edit this site.")
    }
    setOwnerId(data.user?.id ?? null)
    setEditMode(true)
  }, [])

  /**
   * Step 1: email and password. Resolves with `needsCode: true` when the
   * account has two-step login and the code must be entered next.
   */
  const login = useCallback(
    async (email, password) => {
      if (!supabase) throw new Error("Sign-in isn't set up on this site yet.")
      if (!isEmail(email)) throw new Error(MESSAGES.email)
      if (!password) throw new Error('Enter your password.')
      const { error } = await db().auth.signInWithPassword({ email, password })
      if (error) throw new Error(friendlyAuthError(error))
      const twoStep = await getTwoStepStatus()
      if (twoStep.needsCode) return { needsCode: true, twoStepEnabled: true }
      await finishSignIn()
      return { needsCode: false, twoStepEnabled: twoStep.enabled }
    },
    [finishSignIn],
  )

  /** Step 2: the 6-digit code from the authenticator app. */
  const verifyLoginCode = useCallback(
    async (code) => {
      const digits = cleanCode(code)
      if (digits.length !== 6) throw new Error('Enter the 6-digit code from your authenticator app.')
      const { factorId } = await getTwoStepStatus()
      if (!factorId) throw new Error("Two-step login isn't set up for this account.")
      const { error } = await db().auth.mfa.challengeAndVerify({ factorId, code: digits })
      if (error) throw new Error(friendlyAuthError(error))
      await finishSignIn()
    },
    [finishSignIn],
  )

  /** Set-up, part 1: register a new authenticator and get its QR code. */
  const startTwoStepSetup = useCallback(async () => {
    const { data: list, error: listError } = await db().auth.mfa.listFactors()
    if (listError) throw new Error(friendlyAuthError(listError))
    // Clear away any half-finished set-up from an earlier attempt.
    for (const f of list.all.filter((x) => x.factor_type === 'totp' && x.status !== 'verified')) {
      await db().auth.mfa.unenroll({ factorId: f.id })
    }
    const { data, error } = await db().auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: `Authenticator app (${new Date().toISOString().slice(0, 10)})`,
    })
    if (error) throw new Error(friendlyAuthError(error))
    return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret }
  }, [])

  /** Set-up, part 2: confirm the app works by entering its current code. */
  const finishTwoStepSetup = useCallback(async (factorId, code) => {
    const digits = cleanCode(code)
    if (digits.length !== 6) throw new Error('Enter the 6-digit code from your authenticator app.')
    const { error } = await db().auth.mfa.challengeAndVerify({ factorId, code: digits })
    if (error) throw new Error(friendlyAuthError(error))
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

  // Edit controls need a session the database has confirmed as the owner's.
  const isOwner = Boolean(userId) && ownerId === userId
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
      verifyLoginCode,
      getTwoStepStatus,
      startTwoStepSetup,
      finishTwoStepSetup,
      logout,
    }),
    [ready, isOwner, session, editMode, login, verifyLoginCode, startTwoStepSetup, finishTwoStepSetup, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
