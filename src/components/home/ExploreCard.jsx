import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { IconArrowRight } from '../Icons'
import Tilt from '../ui/Tilt'
import { prefersReducedMotion } from '../../utils/webgl'
import { rise } from './motion'
import { canvasSize, drawPlanet } from './planetArt'
import { SpiralGalaxy } from './spiralGalaxy'
import { VortexArt } from './vortexArt'
import { SupernovaArt } from './supernovaArt'

/** @type {{ kind: import('./planetArt').PlanetKind, size: number }[]} */
const ROADMAP_PLANETS = [
  { kind: 'mercury', size: 16 },
  { kind: 'mars', size: 24 },
  { kind: 'earth', size: 34 },
  { kind: 'neptune', size: 42 },
  { kind: 'saturn', size: 48 },
]

/** One planet, painted once at the screen's pixel density. */
function Planet({ kind, size, index }) {
  const ref = useRef(/** @type {HTMLCanvasElement | null} */ (null))
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    drawPlanet(canvas, kind, size)
    // Repaint if the pixel density changes (browser zoom, or moving to another screen).
    const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
    const repaint = () => drawPlanet(canvas, kind, size)
    query.addEventListener('change', repaint)
    return () => query.removeEventListener('change', repaint)
  }, [kind, size])
  const { width, height } = canvasSize(kind, size)
  return (
    <canvas
      ref={ref}
      className="relative shrink-0 transition-transform duration-500 group-hover:-translate-y-1.5"
      style={{ width, height, transitionDelay: `${index * 60}ms` }}
    />
  )
}

/** Total width of the row at scale 1, glow and Saturn's rings included. */
const ROW_WIDTH = ROADMAP_PLANETS.reduce((sum, p) => sum + canvasSize(p.kind, p.size).width, 0)

/** Row of planets, growing left to right, for the roadmap card. They grow with the card, up to 1.5x. */
export function RoadmapArt() {
  const rowRef = useRef(/** @type {HTMLDivElement | null} */ (null))
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const row = rowRef.current
    if (!row) return
    const fit = () => {
      // Leave room for the padding and some space between planets; round so small resizes don't repaint.
      // Down to 0.55x, so the row still fits a card on the narrowest phones (280 px).
      const s = Math.min(1.5, Math.max(0.55, (row.clientWidth - 48) / ROW_WIDTH))
      setScale(Math.floor(s * 10) / 10)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(row)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={rowRef} className="relative flex h-40 items-center justify-between px-3 sm:h-44 sm:px-5" aria-hidden="true">
      <div className="absolute inset-x-8 top-1/2 h-px bg-gradient-to-r from-accent-soft/50 via-accent-soft/30 to-transparent" />
      {ROADMAP_PLANETS.map((p, i) => (
        <Planet key={p.kind} kind={p.kind} size={Math.round(p.size * scale)} index={i} />
      ))}
    </div>
  )
}

const small = () => window.innerWidth < 768

/**
 * An animated 2D canvas thumbnail. It only runs while on screen and while the
 * tab is visible, and speeds up while its card is hovered or focused.
 * @param {{ create: (canvas: HTMLCanvasElement) => { resize(): void, setRunning(on: boolean): void, setHover(on: boolean): void, dispose(): void } }} props
 *        `create` must be a stable (module-level) function.
 */
function CanvasArt({ create }) {
  const canvasRef = useRef(/** @type {HTMLCanvasElement | null} */ (null))

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const art = create(canvas)
    art.resize()

    let onScreen = false
    const update = () => art.setRunning(onScreen && !document.hidden)
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      update()
    })
    seen.observe(canvas)
    const sized = new ResizeObserver(() => art.resize())
    sized.observe(canvas)
    document.addEventListener('visibilitychange', update)

    const card = canvas.closest('a')
    const hoverOn = () => art.setHover(true)
    const hoverOff = () => art.setHover(false)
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
      art.dispose()
    }
  }, [create])

  return (
    <div className="relative h-40 sm:h-44" aria-hidden="true">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  )
}

const createGalaxy = (canvas) => new SpiralGalaxy(canvas, { count: small() ? 2200 : 3000, reducedMotion: prefersReducedMotion() })
const createVortex = (canvas) => new VortexArt(canvas, { strands: small() ? 90 : 130, reducedMotion: prefersReducedMotion() })
const createSupernova = (canvas) => new SupernovaArt(canvas, { lines: small() ? 120 : 170, reducedMotion: prefersReducedMotion() })

/** Sharp, slowly turning spiral galaxy for the certifications card. It spins faster while the card is hovered. */
export const GalaxyArt = () => <CanvasArt create={createGalaxy} />

/** Turning hourglass of light strands with a glowing orange core, for the projects card. */
export const VortexCardArt = () => <CanvasArt create={createVortex} />

/** Blazing golden globe with flowing lines and rings of fire, for the skills card. */
export const SupernovaCardArt = () => <CanvasArt create={createSupernova} />

/** Large clickable destination card on the Home page (PRD H-4, H-5, H-6). */
export default function ExploreCard({ to, eyebrow, title, description, stat, cta, art, index }) {
  return (
    <motion.li variants={rise} custom={index} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }}>
      <Tilt className="h-full">
        <Link
          to={to}
          className="glass-clear group flex h-full flex-col rounded-[2rem] p-6 transition-transform duration-300 hover:-translate-y-1.5 focus-visible:-translate-y-1.5 sm:p-8"
        >
          <div className="pointer-events-none absolute right-0 top-0 h-48 w-48 rounded-full bg-accent/10 blur-3xl transition-opacity duration-300 group-hover:opacity-100" aria-hidden="true" />
          {art}
          {/* Wraps on very narrow screens, so the pill drops below the label instead of widening the card. */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="eyebrow">{eyebrow}</p>
            <span className="pill mr-3 sm:mr-5">{stat}</span>
          </div>
          <h3 className="mt-3 break-words font-display text-2xl font-semibold text-ink sm:text-3xl">{title}</h3>
          <p className="mt-3 flex-1 break-words text-mist">{description}</p>
          <span className="mt-6 inline-flex items-center gap-2 font-semibold text-accent-soft">
            {cta}
            <IconArrowRight className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
          </span>
        </Link>
      </Tilt>
    </motion.li>
  )
}
