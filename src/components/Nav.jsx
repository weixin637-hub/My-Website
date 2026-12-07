import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useAuth } from '../store/AuthContext'
import { useSiteData } from '../store/SiteDataContext'
import { DEFAULT_AVATAR } from '../data/defaultAvatar'
import { IconClose, IconLogout, IconMenu } from './Icons'

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/roadmap', label: 'Roadmap' },
  { to: '/certifications', label: 'Certifications' },
  { to: '/projects', label: 'Projects' },
]

function EditToggle({ compact = false }) {
  const { editMode, setEditMode } = useAuth()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={editMode}
      onClick={() => setEditMode(!editMode)}
      className={`flex min-h-11 items-center gap-2.5 rounded-full border px-3 text-sm font-medium transition-colors ${
        editMode ? 'border-accent-soft/60 bg-accent/20 text-ink' : 'border-accent-soft/20 text-mist hover:text-ink'
      }`}
    >
      <span className={`relative h-5 w-9 rounded-full transition-colors ${editMode ? 'bg-accent' : 'bg-white/15'}`} aria-hidden="true">
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
            editMode ? 'translate-x-[18px]' : 'translate-x-0.5'
          }`}
        />
      </span>
      {compact ? 'Edit' : 'Edit mode'}
    </button>
  )
}

export default function Nav() {
  const { isOwner, logout } = useAuth()
  const { data } = useSiteData()
  const [open, setOpen] = useState(false)
  const location = useLocation()

  useEffect(() => setOpen(false), [location.pathname])

  const linkClass = ({ isActive }) =>
    `relative rounded-full px-4 py-2 text-sm font-medium transition-colors ${
      isActive ? 'bg-accent/20 text-ink shadow-[inset_0_0_0_1px_rgb(185_161_255/0.35)]' : 'text-mist hover:text-ink'
    }`

  return (
    <header className="sticky top-0 z-50 h-[var(--nav-h)] border-b border-white/5 bg-space-950/70 backdrop-blur-xl">
      <nav className="mx-auto flex h-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6" aria-label="Main">
        <Link to="/" className="group flex min-w-0 items-center gap-3 rounded-xl">
          <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-accent-soft/30 shadow-[0_0_20px_-4px_rgb(139_92_246/0.8)]">
            <img src={data.profile.avatar || DEFAULT_AVATAR} alt="" className="h-full w-full object-cover" />
          </span>
          <span className="min-w-0">
            <span className="block font-display text-base font-semibold leading-tight text-ink">{data.profile.name}</span>
            <span className="hidden truncate text-xs text-haze sm:block lg:max-w-[340px]">{data.profile.tagline}</span>
          </span>
        </Link>

        <div className="hidden items-center gap-3 md:flex">
          <ul className="flex items-center gap-1 rounded-full border border-accent-soft/15 bg-white/[0.03] p-1">
            {LINKS.map((l) => (
              <li key={l.to}>
                <NavLink to={l.to} end={l.end} className={linkClass}>
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>
          {isOwner && (
            <div className="flex items-center gap-2">
              <EditToggle />
              <button type="button" onClick={logout} className="btn btn-ghost btn-sm min-h-11">
                <IconLogout className="h-4 w-4" />
                Log out
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          {isOwner && <EditToggle compact />}
          <button
            type="button"
            className="icon-btn"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <IconClose /> : <IconMenu />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="glass-strong absolute inset-x-3 top-[calc(var(--nav-h)+0.5rem)] rounded-2xl p-3 md:hidden"
          >
            <ul className="flex flex-col gap-1">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    end={l.end}
                    className={({ isActive }) =>
                      `flex min-h-12 items-center rounded-xl px-4 text-base font-medium ${
                        isActive ? 'bg-accent/20 text-ink' : 'text-mist hover:bg-white/5'
                      }`
                    }
                  >
                    {l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            {isOwner && (
              <button type="button" onClick={logout} className="btn btn-ghost mt-3 w-full">
                <IconLogout className="h-4 w-4" />
                Log out
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
