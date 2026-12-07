import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../store/AuthContext'
import { useToast } from '../../store/ToastContext'
import CodeInput from './CodeInput'

/**
 * Owner's "Two-step login" panel: shows whether it's on, and walks through
 * setting it up (scan a QR code with an authenticator app, then enter a code).
 */
export default function TwoStepSetup() {
  const { getTwoStepStatus, startTwoStepSetup, finishTwoStepSetup } = useAuth()
  const toast = useToast()
  const [status, setStatus] = useState(/** @type {null | { enabled: boolean }} */ (null))
  const [setup, setSetup] = useState(/** @type {null | { factorId: string, qrCode: string, secret: string }} */ (null))
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    getTwoStepStatus()
      .then((s) => alive && setStatus(s))
      .catch((err) => alive && setError(err.message))
    return () => {
      alive = false
    }
  }, [getTwoStepStatus])

  const begin = async () => {
    setError('')
    setBusy(true)
    try {
      setSetup(await startTwoStepSetup())
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const confirm = async (e) => {
    e.preventDefault()
    if (!setup) return
    setError('')
    setBusy(true)
    try {
      await finishTwoStepSetup(setup.factorId, code)
      setSetup(null)
      setStatus({ enabled: true })
      toast.success('Two-step login is on.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="two-step-heading">
      <h2 id="two-step-heading" className="font-display text-xl font-semibold text-ink">
        Two-step login
      </h2>

      {!status && !error && <p className="mt-2 text-sm text-haze">Checking…</p>}

      {status?.enabled && (
        <p className="mt-2 text-sm text-mist">
          <span className="font-semibold text-emerald-300">On.</span> Signing in asks for a code from your authenticator app
          after your password.
        </p>
      )}

      {status && !status.enabled && !setup && (
        <>
          <p className="mt-2 text-sm text-mist">
            Add a second step to signing in: after your password, you'll enter a 6-digit code from an authenticator app on
            your phone (such as Google Authenticator, Microsoft Authenticator or 1Password). A stolen password alone then
            isn't enough.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-primary" onClick={begin} disabled={busy}>
              {busy ? 'Starting…' : 'Set up two-step login'}
            </button>
            <Link to="/" className="btn btn-ghost">
              Skip for now
            </Link>
          </div>
        </>
      )}

      {setup && (
        <form onSubmit={confirm} noValidate className="mt-3 flex flex-col gap-4">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-mist">
            <li>Open your authenticator app and add a new account.</li>
            <li>Scan this QR code (or type in the key below).</li>
            <li>Enter the 6-digit code the app shows.</li>
          </ol>
          <div className="mx-auto rounded-2xl bg-white p-3">
            <img src={setup.qrCode} alt="QR code for your authenticator app" width={180} height={180} />
          </div>
          <p className="text-center text-xs text-haze">
            Key: <code className="select-all break-all text-mist">{setup.secret}</code>
          </p>
          <CodeInput id="setup-code" value={code} onChange={setCode} />
          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? 'Checking…' : 'Turn on two-step login'}
          </button>
        </form>
      )}

      {error && (
        <p className="field-error mt-3" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
