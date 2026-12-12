import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useSiteData } from '../store/SiteDataContext'
import { formatDateTime, plural } from '../utils/format'
import { STAGE_STATUS } from '../types'
import { usePageMeta } from '../hooks/usePageMeta'
import Footer from '../components/Footer'
import CosmicBackground from '../components/CosmicBackground'
import ProfileForm from '../components/forms/ProfileForm'
import ProfileCard from '../components/home/ProfileCard'
import AboutSection from '../components/home/AboutSection'
import ExploreCard, { GalaxyArt, RoadmapArt, SupernovaCardArt, VortexCardArt } from '../components/home/ExploreCard'
import { rise } from '../components/home/motion'
import Tilt from '../components/ui/Tilt'
import { IconArrowRight, IconSpark } from '../components/Icons'

export default function Home() {
  const { data } = useSiteData()
  const [editingProfile, setEditingProfile] = useState(false)
  const { profile, stages, certs, projects, skills } = data
  const current = stages.find((s) => s.status === STAGE_STATUS.CURRENT)
  usePageMeta(null, `${profile.name}: ${profile.tagline}. Explore my life roadmap, certifications, projects and skills.`)

  return (
    <>
      <CosmicBackground />
      <div className="relative mx-auto max-w-[1200px] px-4 pt-8 sm:px-6 sm:pt-12">
        <section className="relative grid gap-6 lg:grid-cols-[1.15fr_1fr]" aria-labelledby="hero-heading">
          <Tilt max={3} className="h-full">
            <motion.div
              variants={rise}
              initial="hidden"
              animate="show"
              className="glass-clear flex h-full flex-col justify-center rounded-[2rem] p-6 sm:p-10 lg:p-14"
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
          </Tilt>

          <Tilt max={3} className="h-full">
            <ProfileCard onEdit={() => setEditingProfile(true)} />
          </Tilt>
        </section>

        <Tilt max={2}>
          <AboutSection />
        </Tilt>

        <section className="mt-20" aria-labelledby="explore-heading">
          {/* In a glass box, so the galaxy's particles never run through the heading. */}
          <Tilt max={4} className="mx-auto w-fit max-w-full">
            <div className="glass-clear w-fit max-w-full rounded-[2rem] px-8 py-6 text-center sm:px-12">
              <p className="eyebrow">Explore</p>
              <h2 id="explore-heading" className="mt-3 font-display text-3xl font-semibold text-ink sm:text-4xl">
                Choose your destination
              </h2>
            </div>
          </Tilt>
          {/* minmax(0, 1fr): the cards never grow wider than the screen to fit their content. */}
          <ul className="mt-10 grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2">
            <ExploreCard
              index={0}
              to="/roadmap"
              eyebrow="Life roadmap"
              title="My Life Roadmap"
              description="Fly from planet to planet through each stages of my life/education, from primary school to the goals still yet achieved!"
              stat={plural(stages.length, 'stage')}
              cta="Start the journey"
              art={<RoadmapArt />}
            />
            <ExploreCard
              index={1}
              to="/certifications"
              eyebrow="Certifications"
              title="My Certifications"
              description="Drag, zoom and orbit a living galaxy where every glowing star holds one of my certificates :0"
              stat={plural(certs.length, 'certificate')}
              cta="Enter the galaxy"
              art={<GalaxyArt />}
            />
            <ExploreCard
              index={2}
              to="/projects"
              eyebrow="Projects"
              title="My Projects"
              description="Dive into a swirling vortex of light, where every glowing node in its fiery core hold's something that I've built."
              stat={plural(projects.length, 'project')}
              cta="Enter the vortex"
              art={<VortexCardArt />}
            />
            <ExploreCard
              index={3}
              to="/skills"
              eyebrow="Skills"
              title="My Skills"
              description="Watch my skills orbit a blazing golden supernova, with my resume inside its pulsating heart."
              stat={plural(skills.length, 'skill')}
              cta="See the supernova"
              art={<SupernovaCardArt />}
            />
          </ul>
        </section>
      </div>
      <Footer />
      <ProfileForm open={editingProfile} onClose={() => setEditingProfile(false)} />
    </>
  )
}
