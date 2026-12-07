import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { IconArrowRight } from '../Icons'
import { rise } from './motion'

/** Small planet-row illustration for the roadmap card. */
export function RoadmapArt() {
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

/** Small spinning-galaxy illustration for the certifications card. */
export function GalaxyArt() {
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

/** Large clickable destination card on the Home page (PRD H-4, H-5, H-6). */
export default function ExploreCard({ to, eyebrow, title, description, stat, cta, art, index }) {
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
