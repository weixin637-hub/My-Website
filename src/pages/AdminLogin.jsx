import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useAnimationControls } from 'framer-motion'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'
import { usePageMeta } from '../hooks/usePageMeta'
import CodeInput from '../components/admin/CodeInput'
import TwoStepSetup from '../components/admin/TwoStepSetup'
import BlackHolePortal from '../components/admin/BlackHolePortal'
import { prefersReducedMotion } from '../utils/webgl'

/** Seconds into the black hole's plunge before the card comes out of the portal. */
const CARD_DELAY = 1.7
/** Dragging the card up this far (px) plays the plunge all the way back. */
const DRAG_BACK = 280
/** Let go past this share of DRAG_BACK and the portal closes; short of it, it springs open again. */
const DRAG_CLOSE_AT = 0.4

/** Elements a drag must not start on, so typing and clicking still work. */
const INTERACTIVE = 'input, textarea, select, button, a, label'

/** How the hidden sign-in card comes out of the portal, and falls back in. */
const cardReveal = {
  hidden: { opacity: 0, scale: 0.3, rotate: -8, filter: 'blur(12px)', transition: { duration: 0.45, ease: 'easeIn' } },
  shown: (/** @type {boolean} */ instant) => ({
    opacity: 1,
    scale: 1,
    rotate: 0,
    filter: 'blur(0px)',
    transition: { type: 'spring', stiffness: 150, damping: 19, delay: instant ? 0 : CARD_DELAY },
  }),
}

/**
 * Owner sign-in: email + password, then the authenticator code if two-step
 * login is on. Once signed in, this page shows the owner's two-step login
 * settings instead.
 *
 * The card stays hidden until the black hole hanging above it is pulled
 * down: the view plunges through its disk and the card comes out of the
 * portal it leaves. Dragging the card (or empty space) back up plays the
 * plunge backwards under your finger and, let go far enough, hides the card
 * and returns the hole to how it started. Escape or a click on empty space
 * closes it too. The
 * card is kept on the page while hidden (invisible and inert) so a password
 * manager can still fill it in. The hole reacts to the sign-in: it spins
 * faster while checking, flickers red on an error and swallows the screen on
 * success.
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
  const [lit, setLit] = useState(false)
  const [mood, setMood] = useState(/** @type {import('../components/admin/blackHoleScene').HoleMood} */ ('idle'))
  const [moodKey, setMoodKey] = useState(0)
  const [flashKey, setFlashKey] = useState(0)
  const [instant] = useState(() => prefersReducedMotion())
  const stageRef = useRef(/** @type {HTMLDivElement | null} */ (null))
  const cardRef = useRef(/** @type {HTMLDivElement | null} */ (null))
  const handleRef = useRef(/** @type {HTMLButtonElement | null} */ (null))
  const shake = useAnimationControls()
  const portalRef = useRef(/** @type {import('../components/admin/BlackHolePortal').PortalControl | null} */ (null))
  // Drag-back: 0 = card fully out, 1 = dragged all the way back into the hole.
  // Set straight on the element: it changes on every pointer move.
  const backRef = useRef(/** @type {HTMLDivElement | null} */ (null))
  const back = useRef(0)
  const setBack = (/** @type {number} */ b, /** @type {boolean} */ settle = false) => {
    back.current = b
    const el = backRef.current
    if (!el) return
    el.style.transition = settle ? 'opacity 0.35s ease, transform 0.5s cubic-bezier(0.2, 1.4, 0.4, 1)' : 'none'
    el.style.opacity = String(1 - b)
    el.style.transform = b ? `translateY(${-b * 140}px) scale(${1 - 0.45 * b})` : ''
  }
  const drag = useRef(/** @type {{ id: number, startY: number, moved: boolean } | null} */ (null))
  const justDragged = useRef(false)
  usePageMeta('Owner login')

  // Already signed in, or half-way through (code step): no need to pull the black hole.
  useEffect(() => {
    if (isOwner || step === 'code') setLit(true)
  }, [isOwner, step])

  const open = () => {
    if (lit) return
    setLit(true)
    if (!instant) setFlashKey((k) => k + 1)
    // Once the card is out, put the cursor in its first field.
    window.setTimeout(
      () => cardRef.current?.querySelector('input')?.focus({ preventScroll: true }),
      instant ? 50 : CARD_DELAY * 1000 + 300,
    )
  }

  const close = () => {
    if (!lit || busy) return
    setLit(false)
    window.setTimeout(() => handleRef.current?.focus({ preventScroll: true }), 50)
  }

  const startDragBack = (/** @type {import('react').PointerEvent<HTMLDivElement>} */ e) => {
    if (!lit || busy || mood === 'success' || e.button !== 0) return
    const target = /** @type {Element} */ (e.target)
    if (target.closest(INTERACTIVE)) return
    // On touch screens only the grip starts it, so the page can still scroll.
    if (e.pointerType === 'touch' && !target.closest('.portal-grip')) return
    drag.current = { id: e.pointerId, startY: e.clientY, moved: false }
    window.getSelection()?.removeAllRanges()
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const moveDragBack = (/** @type {import('react').PointerEvent<HTMLDivElement>} */ e) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dy = e.clientY - d.startY
    if (!d.moved && Math.abs(dy) < 6) return
    d.moved = true
    const b = Math.max(0, Math.min(1, -dy / DRAG_BACK))
    setBack(b)
    portalRef.current?.scrub(1 - b * 0.85)
  }

  const endDragBack = (/** @type {import('react').PointerEvent<HTMLDivElement>} */ e) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.moved) return
    justDragged.current = true
    window.setTimeout(() => (justDragged.current = false), 0)
    if (back.current > DRAG_CLOSE_AT) {
      close()
      // The card is hidden by now; reset the drag so it comes out whole next time.
      window.setTimeout(() => setBack(0), 500)
    } else {
      portalRef.current?.release(true)
      setBack(0, true)
    }
  }

  // Escape closes the portal again.
  useEffect(() => {
    if (!lit) return undefined
    const onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const fail = (/** @type {unknown} */ err) => {
    setError(err instanceof Error ? err.message : String(err))
    setMood('error')
    setMoodKey((k) => k + 1)
    void shake.start({ x: [0, -14, 12, -8, 5, 0], transition: { duration: 0.5 } })
  }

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
    setMood('success')
    setMoodKey((k) => k + 1)
    toast.success('Welcome back! Edit mode is on.')
    // Let the supernova flare before leaving.
    window.setTimeout(() => navigate('/'), instant ? 0 : 1100)
  }

  const submitPassword = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    setMood('busy')
    try {
      const result = await login(email.trim(), password)
      setPassword('')
      if (result.needsCode) {
        setStep('code')
        setMood('idle')
      } else if (result.twoStepEnabled) welcome()
      // Otherwise stay here: the two-step login set-up is shown next.
      else {
        setMood('success')
        setMoodKey((k) => k + 1)
        toast.success('Signed in. Edit mode is on.')
      }
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  const submitCode = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    setMood('busy')
    try {
      await verifyLoginCode(code)
      welcome()
    } catch (err) {
      fail(err)
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  const card = 'glass ignition-card w-full max-w-md rounded-[2rem] p-8'

  return (
    <div
      ref={stageRef}
      className="ignition-stage flex min-h-[calc(100dvh-var(--nav-h))] flex-col items-center justify-center px-4 py-12"
      data-lit={lit}
      data-mood={mood}
      onClick={(e) => {
        // A click on empty space (not the card) closes the portal; the end of a drag doesn't count.
        if (justDragged.current) return
        if (!cardRef.current?.contains(/** @type {Node} */ (e.target))) close()
      }}
      onPointerDown={startDragBack}
      onPointerMove={moveDragBack}
      onPointerUp={endDragBack}
      onPointerCancel={endDragBack}
      onDragStart={(e) => {
        // A native drag (of selected text) would cancel the drag-back.
        if (lit) e.preventDefault()
      }}
    >
      {flashKey > 0 && (
        <motion.div
          key={flashKey}
          className="ignition-flash"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0, 0.6, 0] }}
          transition={{ duration: 2, times: [0, 0.35, 0.55, 1], ease: 'easeOut' }}
          aria-hidden="true"
        />
      )}

      <BlackHolePortal
        lit={lit}
        onToggle={open}
        mood={mood}
        moodKey={moodKey}
        stageRef={stageRef}
        handleRef={handleRef}
        controlRef={portalRef}
      />

      <motion.div
        ref={cardRef}
        className="ignition-card-wrap flex w-full justify-center"
        variants={cardReveal}
        custom={instant}
        initial={false}
        animate={lit ? 'shown' : 'hidden'}
        inert={!lit}
        aria-hidden={!lit}
      >
        <motion.div animate={shake} className="flex w-full justify-center">
          <div ref={backRef} className="relative flex w-full justify-center">
            <div className="portal-grip" title="Drag up to hide" aria-hidden="true" />
            <AnimatePresence mode="wait" initial={false}>
              {isOwner ? (
                <motion.div key="owner" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className={card}>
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
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}
