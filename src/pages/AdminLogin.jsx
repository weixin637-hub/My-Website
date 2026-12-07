import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'
import { usePageMeta } from '../hooks/usePageMeta'
import CodeInput from '../components/admin/CodeInput'
import TwoStepSetup from '../components/admin/TwoStepSetup'

/**
 * Owner sign-in: email + password, then the authenticator code if two-step
 * login is on. Once signed in, this page shows the owner's two-step login
 * settings instead.
 */
export default function AdminLogin() {
  const { isOwner, user, login, verifyLoginCode, getTwoStepStatus, configured } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [step, setStep] = useState(/** @type {'password' | 'code'} */ ('password'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  usePageMeta('Owner login')

  // Came back mid-sign-in (password done, code not yet entered)? Go straight to the code.
  useEffect(() => {
    if (!user || isOwner) return undefined
    let alive = true
    getTwoStepStatus()
      .then((s) => alive && s.needsCode && setStep('code'))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [user, isOwner, getTwoStepStatus])

  const welcome = () => {
    toast.success('Welcome back! Edit mode is on.')
    navigate('/')
  }

  const submitPassword = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const result = await login(email.trim(), password)
      setPassword('')
      if (result.needsCode) setStep('code')
      else if (result.twoStepEnabled) welcome()
      // Otherwise stay here: the two-step login set-up is shown next.
      else toast.success('Signed in. Edit mode is on.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const submitCode = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await verifyLoginCode(code)
      welcome()
    } catch (err) {
      setError(err.message)
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  const card = 'glass w-full max-w-md rounded-[2rem] p-8'

  return (
    <div className="flex min-h-[calc(100dvh-var(--nav-h))] items-center justify-center px-4 py-12">
      {isOwner ? (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className={card}>
          <p className="eyebrow">Owner account</p>
          <h1 className="mt-3 font-display text-3xl font-semibold">You're signed in</h1>
          <p className="mt-2 text-sm text-haze">{user?.email}</p>
          <div className="mt-8 border-t border-white/10 pt-6">
            <TwoStepSetup />
          </div>
        </motion.div>
      ) : step === 'code' ? (
        <motion.form
          key="code"
          onSubmit={submitCode}
          noValidate
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className={card}
        >
          <p className="eyebrow">Owner only</p>
          <h1 className="mt-3 font-display text-3xl font-semibold">Enter your code</h1>
          <p className="mt-2 text-sm text-haze">Open your authenticator app and enter the 6-digit code for this site.</p>
          <div className="mt-8 flex flex-col gap-5">
            <CodeInput id="login-code" value={code} onChange={setCode} autoFocus />
            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn-primary w-full" disabled={busy}>
              {busy ? 'Checking…' : 'Sign in'}
            </button>
          </div>
        </motion.form>
      ) : (
        <motion.form
          key="password"
          onSubmit={submitPassword}
          noValidate
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className={card}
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
      )}
    </div>
  )
}
