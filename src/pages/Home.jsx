import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useSiteData } from '../store/SiteDataContext'
import { useAuth } from '../store/AuthContext'
import { formatDateTime } from '../utils/format'
import { isFinishedProject, sortByDate } from '../utils/siteRules'
import { STAGE_STATUS } from '../types'
import { useGlidingScroll } from '../hooks/useGlidingScroll'
import { usePageMeta } from '../hooks/usePageMeta'
import Footer from '../components/Footer'
import RealisticStarfield from '../components/RealisticStarfield'
import ProfileForm from '../components/forms/ProfileForm'
import AboutSection from '../components/home/AboutSection'
import PlaceRow from '../components/home/PlaceRow'
import { GalaxyArt, RoadmapArt, SupernovaCardArt, VortexCardArt } from '../components/home/SceneArt'
import WorldTreeMap from '../components/home/WorldTreeMap'
import { rise } from '../components/home/motion'
import { IconArrowRight, IconEdit, IconExternal } from '../components/Icons'

/** Shown under the name until the owner can save their own (supabase/06_headline.sql). */
const DEFAULT_HEADLINE = 'A Gen Z who is finding a path for himself :D'

/** "Python, SQL, AI and 15 more" */
function firstFew(names, count = 3) {
  const rest = names.length - count
  return rest > 0 ? `${names.slice(0, count).join(', ')} and ${rest} more` : names.join(', ')
}

export default function Home() {
  const { data } = useSiteData()
  const { editing } = useAuth()
  const [editingProfile, setEditingProfile] = useState(false)
  const bentSpaceRef = useRef(null) // where the wormhole draws the stars itself
  const { profile, stages, certs, projects, skills } = data
  useGlidingScroll()
  usePageMeta(null, `${profile.name}: ${profile.tagline}. Explore my life roadmap, certifications, projects and skills.`)

  const headline = profile.headline ?? DEFAULT_HEADLINE
  const current = stages.find((s) => s.status === STAGE_STATUS.CURRENT)
  const finished = projects.filter(isFinishedProject)
  const featured = finished[0]
  const inTheMaking = projects.length - finished.length
  const newestCert = sortByDate(certs, 'newest')[0]
  const contacts = [
    profile.links.linkedin && { href: profile.links.linkedin, label: 'LinkedIn' },
    profile.links.github && { href: profile.links.github, label: 'GitHub' },
    profile.links.email && { href: `mailto:${profile.links.email}`, label: 'Email' },
    profile.resume && { href: profile.resume, label: 'Resume' },
  ].filter(Boolean)

  return (
    <div className="cover">
      <div className="cover-sky" aria-hidden="true" />
      <RealisticStarfield clearing={bentSpaceRef} />

      <section className="cover-hero map:h-[calc(100dvh-var(--nav-h))] map:max-h-[1000px] map:min-h-[660px]" aria-labelledby="hero-heading">
        <div className="pointer-events-none mx-auto max-w-[1200px] px-4 pt-7 sm:px-6 sm:pt-12 map:pt-[min(4.5rem,7vh)]">
          <motion.div variants={rise} initial="hidden" animate="show" className="cover-words pointer-events-auto w-fit max-w-full">
            <h1 id="hero-heading" className="cover-name font-display font-semibold text-ink">
              {profile.name}
            </h1>
            {headline && (
              <p className="mt-3 max-w-[37rem] text-xl font-medium text-ink sm:text-2xl map:mt-5 map:text-[1.75rem] map:leading-snug">
                {headline}
              </p>
            )}
            <p className="mt-2 text-mist sm:text-lg">
              {current ? [current.course, current.school].filter(Boolean).join(', ') : profile.tagline}
            </p>
            <div className="mt-5 flex flex-wrap gap-3 map:mt-7">
              <Link to="/certifications" className="cover-btn cover-btn--solid">
                See my certificates
              </Link>
              <Link to="/skills" className="cover-btn">
                See my skills
              </Link>
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-5 map:mt-4" aria-label="Contact and resume">
              {contacts.map(({ href, label }) => (
                <li key={label}>
                  <a href={href} target="_blank" rel="noopener noreferrer" className="text-link">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
            {editing && (
              <button type="button" className="btn btn-ghost btn-sm mt-3 min-h-11" onClick={() => setEditingProfile(true)}>
                <IconEdit className="h-4 w-4" />
                Edit profile
              </button>
            )}
          </motion.div>
        </div>
        <WorldTreeMap data={data} bentSpaceRef={bentSpaceRef} />
      </section>

      <div className="relative mx-auto max-w-[1200px] px-4 sm:px-6">
        {featured && (
          <motion.section
            variants={rise}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: '-80px' }}
            className="grid items-center gap-8 pt-16 sm:pt-24 lg:grid-cols-[1fr_26rem] lg:gap-16"
            aria-labelledby="built-heading"
          >
            <div>
              <h2 id="built-heading" className="text-lg font-medium text-accent-soft">
                Something I've built
              </h2>
              <h3 className="mt-3 font-display text-3xl font-semibold leading-tight text-ink sm:text-4xl">{featured.name}</h3>
              <p className="mt-5 max-w-[58ch] text-lg text-mist">{featured.description}</p>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link to="/projects" className="cover-btn">
                  See my projects
                  <IconArrowRight className="h-4 w-4" />
                </Link>
                {featured.link && (
                  <a href={featured.link} target="_blank" rel="noopener noreferrer" className="text-link">
                    Open this project
                    <IconExternal className="h-4 w-4" />
                  </a>
                )}
              </div>
              {inTheMaking > 0 && <p className="mt-4 text-sm text-haze">{inTheMaking} more in the making.</p>}
            </div>
            <div className="max-lg:order-first">
              <VortexCardArt />
            </div>
          </motion.section>
        )}

        <AboutSection />

        <section className="pt-20 sm:pt-28" aria-labelledby="explore-heading">
          <h2 id="explore-heading" className="font-display text-2xl font-semibold text-ink sm:text-3xl">
            Choose your destination
          </h2>
          <ul className="mt-8 border-b border-white/12">
            <PlaceRow
              to="/roadmap"
              title="My journey"
              description="Fly from planet to planet through each stage of my life, from primary school to the goals I haven't reached yet."
              detail={stages.length > 1 && `${stages[0].label} to ${stages[stages.length - 1].label}`}
              art={<RoadmapArt />}
            />
            <PlaceRow
              to="/certifications"
              title="My certificates"
              description="Drag, zoom and orbit a living galaxy where every glowing star holds one of my certificates."
              detail={newestCert && `Newest: ${newestCert.name}`}
              art={<GalaxyArt />}
            />
            <PlaceRow
              to="/skills"
              title="My skills"
              description="Watch my skills orbit a blazing golden supernova, with my resume inside its pulsating heart."
              detail={skills.length > 0 && firstFew(skills.map((s) => s.name))}
              art={<SupernovaCardArt />}
            />
          </ul>
          <p className="mt-6 text-sm text-haze">Last updated {formatDateTime(data.updatedAt)}</p>
        </section>
      </div>
      <Footer />
      <ProfileForm open={editingProfile} onClose={() => setEditingProfile(false)} />
    </div>
  )
}
