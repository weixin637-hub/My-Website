import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'
import { usePageMeta } from '../hooks/usePageMeta'

export default function AdminLogin() {
  const { isOwner, login, configured } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  usePageMeta('Owner login')

  if (isOwner) return <Navigate to="/" replace />

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(email.trim(), password)
      toast.success('Welcome back! Edit mode is on.')
      navigate('/')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100dvh-var(--nav-h))] items-center justify-center px-4 py-12">
      <motion.form
        onSubmit={submit}
        noValidate
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass w-full max-w-md rounded-[2rem] p-8"
      >
        <p className="eyebrow">Owner only</p>
        <h1 className="mt-3 font-display text-3xl font-semibold">Sign in</h1>
        <p className="mt-2 text-sm text-haze">Log in to switch on edit mode and update your content.</p>

        <div className="mt-8 flex flex-col gap-5">
          <div>
            <label htmlFor="email" className="field-label">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              className="field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="password" className="field-label">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              className="field"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary w-full" disabled={busy || !configured}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </div>

        {!configured && (
          <p className="mt-6 rounded-xl border border-amber-300/25 bg-amber-300/5 p-3 text-xs leading-relaxed text-amber-100/80">
            Sign-in isn't set up on this site yet: the Supabase connection settings are missing.
          </p>
        )}
        <p className="mt-6 text-xs text-haze">You'll be signed out automatically when you close the browser.</p>
      </motion.form>
    </div>
  )
}
