import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useSiteData } from '../store/SiteDataContext'
import { useAuth } from '../store/AuthContext'
import { useToast } from '../store/ToastContext'
import { DEFAULT_AVATAR } from '../data/defaultAvatar'
import { formatDateTime, plural } from '../lib/format'
import { sanitizeHtml } from '../lib/sanitize'
import { usePageMeta } from '../lib/usePageMeta'
import Footer from '../components/Footer'
import CosmicBackground from '../components/CosmicBackground'
import ProfileForm from '../components/forms/ProfileForm'
import RichTextEditor from '../components/RichTextEditor'
import {
  IconArrowRight,
  IconEdit,
  IconGithub,
  IconLinkedin,
  IconMail,
  IconSpark,
} from '../components/Icons'

const rise = {
  hidden: { opacity: 0, y: 24 },
  show: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.6, delay: i * 0.08, ease: [0.2, 0.8, 0.2, 1] } }),
}

function ProfileCard({ onEdit }) {
  const { data } = useSiteData()
  const { editing } = useAuth()
  const { profile, stages, certs } = data
  const current = stages.find((s) => s.status === 'current')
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
      className="glass-clear flex flex-col gap-4 rounded-[2rem] p-4 sm:p-6"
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

function AboutSection() {
  const { data, updateProfile } = useSiteData()
  const { editing } = useAuth()
  const toast = useToast()
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      await updateProfile({ about: draft })
      toast.success('About section saved.')
      setDraft(null)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <motion.section
      id="about"
      variants={rise}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-80px' }}
      className="glass-clear mt-6 scroll-mt-28 rounded-[2rem] p-6 sm:p-10"
      aria-labelledby="about-heading"
    >
      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        <div>
          <p className="eyebrow">About</p>
          <h2 id="about-heading" className="mt-3 font-display text-3xl font-semibold text-ink sm:text-4xl">
            A little about me
          </h2>
          {editing && draft === null && (
            <button type="button" className="btn btn-ghost btn-sm mt-5" onClick={() => setDraft(data.profile.about)}>
              <IconEdit className="h-4 w-4" />
              Edit about
            </button>
          )}
        </div>
        {draft !== null ? (
          <div>
            <RichTextEditor label="About text" value={draft} onChange={setDraft} minHeight={220} />
            <div className="mt-4 flex justify-end gap-3">
              <button type="button" className="btn btn-ghost" onClick={() => setDraft(null)}>
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={save} disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </div>
        ) : (
          <div
            className="prose-space max-w-[68ch] text-base sm:text-lg"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(data.profile.about) }}
          />
        )}
      </div>
    </motion.section>
  )
}

function RoadmapArt() {
  const dots = ['#8b5cf6', '#38bdf8', '#f472b6', '#f59e0b']
  return (
    <div className="relative flex h-32 items-center justify-between px-6" aria-hidden="true">
      <div className="absolute inset-x-10 top-1/2 h-px bg-gradient-to-r from-accent-soft/60 via-accent-soft/40 to-transparent" />
      {dots.map((c, i) => (
        <span
          key={c}
          className="relative rounded-full transition-transform duration-500 group-hover:-translate-y-1.5"
          style={{
            width: 22 + i * 10,
            height: 22 + i * 10,
            background: `radial-gradient(circle at 30% 30%, #fff 0, ${c} 35%, #120a2a 100%)`,
            boxShadow: `0 0 30px -4px ${c}`,
            transitionDelay: `${i * 60}ms`,
          }}
        />
      ))}
    </div>
  )
}

function GalaxyArt() {
  return (
    <div className="relative flex h-32 items-center justify-center" aria-hidden="true">
      <div
        className="animate-spin-slow h-28 w-28 rounded-full opacity-90 transition-transform duration-500 group-hover:scale-110"
        style={{
          background:
            'radial-gradient(circle, #fff3d6 0 6%, transparent 30%), conic-gradient(from 0deg, transparent, rgb(255 179 107 / 0.7), transparent 25%, rgb(244 114 182 / 0.6), transparent 50%, rgb(139 92 246 / 0.7), transparent 75%, rgb(255 179 107 / 0.5), transparent)',
          maskImage: 'radial-gradient(circle, #000 35%, transparent 70%)',
          WebkitMaskImage: 'radial-gradient(circle, #000 35%, transparent 70%)',
          filter: 'blur(0.5px)',
        }}
      />
      <div className="absolute h-36 w-36 rounded-full bg-accent/20 blur-2xl" />
    </div>
  )
}

function ExploreCard({ to, eyebrow, title, description, stat, cta, art, index }) {
  return (
    <motion.li variants={rise} custom={index} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }}>
      <Link
        to={to}
        className="glass-clear group flex h-full flex-col rounded-[2rem] p-6 transition-transform duration-300 hover:-translate-y-1.5 focus-visible:-translate-y-1.5 sm:p-8"
      >
        <div className="pointer-events-none absolute right-0 top-0 h-48 w-48 rounded-full bg-accent/10 blur-3xl transition-opacity duration-300 group-hover:opacity-100" aria-hidden="true" />
        {art}
        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="eyebrow">{eyebrow}</p>
          <span className="pill mr-3 sm:mr-5">{stat}</span>
        </div>
        <h3 className="mt-3 font-display text-2xl font-semibold text-ink sm:text-3xl">{title}</h3>
        <p className="mt-3 flex-1 text-mist">{description}</p>
        <span className="mt-6 inline-flex items-center gap-2 font-semibold text-accent-soft">
          {cta}
          <IconArrowRight className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
        </span>
      </Link>
    </motion.li>
  )
}

export default function Home() {
  const { data } = useSiteData()
  const [editingProfile, setEditingProfile] = useState(false)
  const { profile, stages, certs } = data
  const current = stages.find((s) => s.status === 'current')
  usePageMeta(null, `${profile.name}: ${profile.tagline}. Explore my life roadmap and certifications.`)

  return (
    <>
      <CosmicBackground />
      <div className="relative mx-auto max-w-[1200px] px-4 pt-8 sm:px-6 sm:pt-12">
        <section className="relative grid gap-6 lg:grid-cols-[1.15fr_1fr]" aria-labelledby="hero-heading">
          <motion.div
            variants={rise}
            initial="hidden"
            animate="show"
            className="glass-clear flex flex-col justify-center rounded-[2rem] p-6 sm:p-10 lg:p-14"
          >
            {current && (
              <p className="pill w-fit border-accent-soft/35 bg-accent/10 text-ink">
                <IconSpark className="h-4 w-4 text-accent-soft" />
                Now: {current.course || current.school}
              </p>
            )}
            <p className="eyebrow mt-8">Personal profile</p>
            <h1
              id="hero-heading"
              className="text-gradient mt-4 font-display text-5xl font-semibold leading-[0.95] tracking-tight sm:text-6xl lg:text-7xl"
            >
              Heya! I'm {profile.name}!
            </h1>
            <p className="mt-6 max-w-[52ch] text-lg text-mist">
              {profile.tagline}. Travel through the planets of my life so far, or dive into a galaxy where every
              star is a certificate I've earned.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/roadmap" className="btn btn-primary">
                Explore my journey
                <IconArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/certifications" className="btn btn-ghost">
                Enter the galaxy
              </Link>
            </div>
            <p className="mt-8 text-sm text-haze">Last updated {formatDateTime(data.updatedAt)}</p>
          </motion.div>

          <ProfileCard onEdit={() => setEditingProfile(true)} />
        </section>

        <AboutSection />

        <section className="mt-20" aria-labelledby="explore-heading">
          <div className="text-center">
            <p className="eyebrow">Explore</p>
            <h2 id="explore-heading" className="mt-3 font-display text-3xl font-semibold text-ink sm:text-4xl">
              Choose your destination
            </h2>
          </div>
          <ul className="mt-10 grid gap-6 md:grid-cols-2">
            <ExploreCard
              index={0}
              to="/roadmap"
              eyebrow="Life roadmap"
              title="My Life Roadmap"
              description="Fly from planet to planet through each stage of my education, from primary school to the goals still ahead."
              stat={plural(stages.length, 'stage')}
              cta="Start the journey"
              art={<RoadmapArt />}
            />
            <ExploreCard
              index={1}
              to="/certifications"
              eyebrow="Certifications"
              title="My Certifications"
              description="Drag, zoom and orbit a living galaxy where every glowing star holds one of my certificates."
              stat={plural(certs.length, 'certificate')}
              cta="Enter the galaxy"
              art={<GalaxyArt />}
            />
          </ul>
        </section>
      </div>
      <Footer />
      <ProfileForm open={editingProfile} onClose={() => setEditingProfile(false)} />
    </>
  )
}
