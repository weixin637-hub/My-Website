import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '../../utils/webgl'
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

/** Row of planets, growing left to right, for the roadmap link. They grow with the space they have, up to 1.5x. */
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
    <div ref={rowRef} className="relative flex h-24 items-center justify-between px-3 sm:h-44 sm:px-5" aria-hidden="true">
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
    <div className="scene-art relative h-32 sm:h-44" aria-hidden="true">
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
