import { createContext, useCallback, useContext, useMemo, useState } from 'react'

// ⚠️ PLACEHOLDER AUTH (front-end only, PRD build phase 2).
// There is no back end yet, so this accepts any well-formed email + password and
// only flips a flag in sessionStorage. It is NOT security: edits made in "owner
// mode" are saved only in the current browser. Replace login() with a real
// authentication service when the back end is built.
const SESSION_KEY = 'weixin-owner-session'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [isOwner, setIsOwner] = useState(() => sessionStorage.getItem(SESSION_KEY) === '1')
  const [editMode, setEditMode] = useState(false)

  const login = useCallback(async (email, password) => {
    await new Promise((r) => setTimeout(r, 400))
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email address.')
    if (!password || password.length < 6) throw new Error('Password must be at least 6 characters.')
    sessionStorage.setItem(SESSION_KEY, '1')
    setIsOwner(true)
    setEditMode(true)
  }, [])

  const logout = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY)
    setIsOwner(false)
    setEditMode(false)
  }, [])

  const value = useMemo(
    () => ({
      isOwner,
      // Edit controls are only ever visible to a logged-in owner with edit mode on (A-2, A-3).
      editing: isOwner && editMode,
      editMode,
      setEditMode,
      login,
      logout,
    }),
    [isOwner, editMode, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
