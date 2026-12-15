import { lazy, Suspense } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { SiteDataProvider, useSiteData } from './store/SiteDataContext'
import { AuthProvider } from './store/AuthContext'
import { ToastProvider } from './store/ToastContext'
import Nav from './components/Nav'
import ErrorBoundary from './components/ErrorBoundary'
import Starfield from './components/Starfield'
import PageLoader from './components/layout/PageLoader'
import OfflineNotice from './components/layout/OfflineNotice'
import LoadError from './components/layout/LoadError'
import Home from './pages/Home'
import AdminLogin from './pages/AdminLogin'
import NotFound from './pages/NotFound'
import { PAGE_PALETTES, usePagePalette } from './theme/palette'

// The 3D pages pull in three.js, so they load on demand.
const Roadmap = lazy(() => import('./pages/Roadmap'))
const Certifications = lazy(() => import('./pages/Certifications'))
const Projects = lazy(() => import('./pages/Projects'))
const Skills = lazy(() => import('./pages/Skills'))

/** The page palette's background glows (styled in base.css), behind everything. */
/** Pages that draw their own (realistic) stars instead of the plain starfield. */
const OWN_STARS = ['/roadmap', '/projects', '/skills']

const PageGlow = () => <div className="page-glow pointer-events-none fixed inset-0 -z-20" aria-hidden="true" />

function Shell() {
  const { status } = useSiteData()
  // Home draws its own animated cosmic background.
  const { pathname } = useLocation()
  const isHome = pathname === '/'
  // Each page has its own colour palette. The roadmap sets its own, from the stage
  // on screen.
  usePagePalette(PAGE_PALETTES[pathname] ?? null, pathname === '/roadmap')

  // Short loading glow until the real content arrives from the database.
  if (status === 'loading') {
    return (
      <>
        <PageGlow />
        <Starfield />
        <PageLoader fullScreen />
      </>
    )
  }

  if (status === 'error') {
    return (
      <>
        <PageGlow />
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
      <PageGlow />
      {!isHome && !OWN_STARS.includes(pathname) && <Starfield />}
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
              <Route path="/skills" element={<Skills />} />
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
