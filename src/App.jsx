import { lazy, Suspense, useState } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { SiteDataProvider, useSiteData } from './store/SiteDataContext'
import { AuthProvider } from './store/AuthContext'
import { ToastProvider } from './store/ToastContext'
import Nav from './components/Nav'
import ErrorBoundary from './components/ErrorBoundary'
import Starfield from './components/Starfield'
import Home from './pages/Home'
import AdminLogin from './pages/AdminLogin'
import NotFound from './pages/NotFound'

// The 3D pages pull in three.js, so they load on demand.
const Roadmap = lazy(() => import('./pages/Roadmap'))
const Certifications = lazy(() => import('./pages/Certifications'))
const Projects = lazy(() => import('./pages/Projects'))

function PageLoader({ fullScreen = false }) {
  return (
    <div
      className={`flex items-center justify-center ${fullScreen ? 'h-dvh' : 'h-[calc(100dvh-var(--nav-h))]'}`}
      role="status"
    >
      <span className="relative flex h-12 w-12">
        <span className="animate-pulse-ring absolute inset-0 rounded-full border border-accent-soft/60" />
        <span className="m-auto h-3 w-3 rounded-full bg-accent-soft shadow-[0_0_20px_4px_rgb(139_92_246/0.8)]" />
      </span>
      <span className="sr-only">Loading…</span>
    </div>
  )
}

/** Small notice when the database couldn't be reached and the last saved copy is shown. */
function OfflineNotice() {
  const { offline, reload } = useSiteData()
  const [hidden, setHidden] = useState(false)
  if (!offline || hidden) return null
  return (
    <div
      role="status"
      className="glass-strong fixed bottom-4 left-1/2 z-[60] flex w-[min(92vw,560px)] -translate-x-1/2 items-center gap-3 rounded-2xl border-amber-300/30 px-4 py-3 text-sm text-amber-100"
    >
      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-300" aria-hidden="true" />
      <span className="flex-1">
        Couldn't load the latest content, so the last saved copy is shown. Editing is paused.
      </span>
      <button type="button" className="btn btn-ghost btn-sm" onClick={reload}>
        Retry
      </button>
      <button type="button" className="px-2 text-haze hover:text-ink" onClick={() => setHidden(true)} aria-label="Dismiss notice">
        ✕
      </button>
    </div>
  )
}

/** Shown when the content couldn't be loaded and this browser has no saved copy. */
function LoadError() {
  const { reload } = useSiteData()
  const [busy, setBusy] = useState(false)
  const retry = async () => {
    setBusy(true)
    await reload()
    setBusy(false)
  }
  return (
    <div className="flex h-dvh items-center justify-center px-4" role="alert">
      <div className="glass max-w-md rounded-[2rem] p-8 text-center">
        <p className="eyebrow">Temporarily unavailable</p>
        <h1 className="mt-3 font-display text-2xl font-semibold text-ink">The site's content couldn't be loaded</h1>
        <p className="mt-3 text-mist">This is usually a short connection problem. Please try again in a moment.</p>
        <button type="button" className="btn btn-primary mt-6" onClick={retry} disabled={busy}>
          {busy ? 'Trying again…' : 'Try again'}
        </button>
      </div>
    </div>
  )
}

function Shell() {
  const { status } = useSiteData()
  // Home draws its own animated cosmic background.
  const { pathname } = useLocation()
  const isHome = pathname === '/'

  // Short loading glow until the real content arrives from the database.
  if (status === 'loading') {
    return (
      <>
        <Starfield />
        <PageLoader fullScreen />
      </>
    )
  }

  if (status === 'error') {
    return (
      <>
        <Starfield />
        <LoadError />
      </>
    )
  }

  return (
    <>
      <a
        href="#main"
        className="sr-only z-[200] rounded-full bg-accent px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      {!isHome && <Starfield />}
      <Nav />
      <main id="main">
        {/* One failing page shows a recoverable message; the nav keeps working. */}
        <ErrorBoundary resetKey={pathname}>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/roadmap" element={<Roadmap />} />
              <Route path="/certifications" element={<Certifications />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
      <OfflineNotice />
    </>
  )
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <SiteDataProvider>
        <AuthProvider>
          <ToastProvider>
            <Shell />
          </ToastProvider>
        </AuthProvider>
      </SiteDataProvider>
    </MotionConfig>
  )
}
