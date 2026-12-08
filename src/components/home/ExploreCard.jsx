import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { IconArrowRight } from '../Icons'
import { prefersReducedMotion } from '../../utils/webgl'
import { rise } from './motion'
import { SpiralGalaxy } from './spiralGalaxy'

/** Small planet-row illustration for the roadmap card. */
export function RoadmapArt() {
  const dots = ['#8b5cf6', '#38bdf8', '#f472b6', '#f59e0b']
  return (
    <div className="relative flex h-40 items-center justify-between px-6 sm:h-44" aria-hidden="true">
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

/** Sharp, slowly turning spiral galaxy for the certifications card. It spins faster while the card is hovered. */
export function GalaxyArt() {
  const canvasRef = useRef(/** @type {HTMLCanvasElement | null} */ (null))

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const galaxy = new SpiralGalaxy(canvas, {
      count: window.innerWidth < 768 ? 2200 : 3000,
      reducedMotion: prefersReducedMotion(),
    })
    galaxy.resize()

    let onScreen = false
    const update = () => galaxy.setRunning(onScreen && !document.hidden)
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      update()
    })
    seen.observe(canvas)
    const sized = new ResizeObserver(() => galaxy.resize())
    sized.observe(canvas)
    document.addEventListener('visibilitychange', update)

    const card = canvas.closest('a')
    const hoverOn = () => galaxy.setHover(true)
    const hoverOff = () => galaxy.setHover(false)
    card?.addEventListener('pointerenter', hoverOn)
    card?.addEventListener('pointerleave', hoverOff)
    card?.addEventListener('focus', hoverOn)
    card?.addEventListener('blur', hoverOff)

    return () => {
      seen.disconnect()
      sized.disconnect()
      document.removeEventListener('visibilitychange', update)
      card?.removeEventListener('pointerenter', hoverOn)
      card?.removeEventListener('pointerleave', hoverOff)
      card?.removeEventListener('focus', hoverOn)
      card?.removeEventListener('blur', hoverOff)
      galaxy.dispose()
    }
  }, [])

  return (
    <div className="relative h-40 sm:h-44" aria-hidden="true">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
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
