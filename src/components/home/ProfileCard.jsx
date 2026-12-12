import { motion } from 'framer-motion'
import { useSiteData } from '../../store/SiteDataContext'
import { useAuth } from '../../store/AuthContext'
import { DEFAULT_AVATAR } from '../../data/defaultAvatar'
import { STAGE_STATUS } from '../../types'
import { IconEdit, IconGithub, IconLinkedin, IconMail } from '../Icons'
import { rise } from './motion'

/** Right-hand hero card: photo, name, tagline, quick links and stat tiles (PRD H-1, H-7). */
export default function ProfileCard({ onEdit }) {
  const { data } = useSiteData()
  const { editing } = useAuth()
  const { profile, stages, certs } = data
  const current = stages.find((s) => s.status === STAGE_STATUS.CURRENT)
  const issuers = new Set(certs.map((c) => c.issuer).filter(Boolean)).size
  const links = [
    profile.links.linkedin && { href: profile.links.linkedin, label: 'LinkedIn', icon: IconLinkedin },
    profile.links.github && { href: profile.links.github, label: 'GitHub', icon: IconGithub },
    profile.links.email && { href: `mailto:${profile.links.email}`, label: 'Email', icon: IconMail },
  ].filter(Boolean)

  return (
    <motion.aside
      variants={rise}
      custom={1}
      initial="hidden"
      animate="show"
      className="glass-clear flex h-full flex-col gap-4 rounded-[2rem] p-4 sm:p-6"
      aria-label="Profile summary"
    >
      <div className="soft-panel soft-panel-accent rounded-[1.5rem] p-6">
        <div className="pointer-events-none absolute right-0 top-0 h-40 w-40 rounded-full bg-accent/25 blur-3xl" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3">
          <p className="eyebrow">Profile</p>
          {editing && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onEdit}>
              <IconEdit className="h-4 w-4" />
              Edit profile
            </button>
          )}
        </div>

        {/* Circular avatar with an orbiting ring (H-1) */}
        <div className="relative mt-5 h-36 w-36">
          <div className="animate-spin-slow absolute -inset-3 rounded-full border border-dashed border-accent-soft/40" aria-hidden="true">
            <span className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-ember shadow-[0_0_12px_3px_rgb(255_179_107/0.7)]" />
          </div>
          <img
            src={profile.avatar || DEFAULT_AVATAR}
            alt={profile.avatar ? profile.avatarAlt || `Portrait of ${profile.name}` : 'Default avatar'}
            className="h-36 w-36 rounded-full border-2 border-accent-soft/40 object-cover shadow-[0_0_50px_-10px_rgb(139_92_246/0.9)]"
          />
        </div>

        <h2 className="mt-6 font-display text-3xl font-semibold text-ink sm:text-4xl">{profile.name}</h2>
        <p className="mt-2 text-mist">{profile.tagline}</p>

        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Highlights">
          {current && <li className="pill">{current.school}</li>}
          {current?.course && <li className="pill">{current.course}</li>}
        </ul>

        {links.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-2" aria-label="Quick links">
            {links.map(({ href, label, icon: Icon }) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm min-h-11">
                  <Icon className="h-4 w-4" />
                  {label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      <dl className="grid grid-cols-3 gap-3">
        {[
          [stages.length, 'Life stages'],
          [certs.length, 'Certificates'],
          [issuers, 'Issuers'],
        ].map(([n, label]) => (
          <div key={label} className="soft-panel flex flex-col rounded-2xl p-4">
            <dt className="order-2 text-sm text-haze">{label}</dt>
            <dd className="font-display text-2xl font-semibold text-ink sm:text-3xl">{n}</dd>
          </div>
        ))}
      </dl>
    </motion.aside>
  )
}
