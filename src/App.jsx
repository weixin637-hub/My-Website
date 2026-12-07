import { lazy, Suspense } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { SiteDataProvider } from './store/SiteDataContext'
import { AuthProvider } from './store/AuthContext'
import { ToastProvider } from './store/ToastContext'
import Nav from './components/Nav'
import Starfield from './components/Starfield'
import Home from './pages/Home'
import AdminLogin from './pages/AdminLogin'
import NotFound from './pages/NotFound'

// The 3D pages pull in three.js, so they load on demand.
const Roadmap = lazy(() => import('./pages/Roadmap'))
const Certifications = lazy(() => import('./pages/Certifications'))
const Projects = lazy(() => import('./pages/Projects'))

function PageLoader() {
  return (
    <div className="flex h-[calc(100dvh-var(--nav-h))] items-center justify-center" role="status">
      <span className="relative flex h-12 w-12">
        <span className="animate-pulse-ring absolute inset-0 rounded-full border border-accent-soft/60" />
        <span className="m-auto h-3 w-3 rounded-full bg-accent-soft shadow-[0_0_20px_4px_rgb(139_92_246/0.8)]" />
      </span>
      <span className="sr-only">Loading…</span>
    </div>
  )
}

export default function App() {
  // Home draws its own animated cosmic background.
  const isHome = useLocation().pathname === '/'
  return (
    <MotionConfig reducedMotion="user">
      <SiteDataProvider>
        <AuthProvider>
          <ToastProvider>
            <a
              href="#main"
              className="sr-only z-[200] rounded-full bg-accent px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
            >
              Skip to content
            </a>
            {!isHome && <Starfield />}
            <Nav />
            <main id="main">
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
            </main>
          </ToastProvider>
        </AuthProvider>
      </SiteDataProvider>
    </MotionConfig>
  )
}
