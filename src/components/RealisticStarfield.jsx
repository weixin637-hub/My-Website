import { useEffect, useRef } from 'react'
import { SPARKLE, STARS_PER_PX, randomStar } from '../utils/starRecipe'
import { prefersReducedMotion } from '../utils/webgl'

/** Draw one star the way scripts/make-star-tiles.mjs does. */
function paintStar(ctx, { kind, r, opacity, tint }, x, y) {
  const disc = (radius, alpha) => {
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
  }
  const spikes = (length, turn, alpha) => {
    ctx.globalAlpha = alpha
    ctx.beginPath()
    for (let k = 0; k < 8; k++) {
      const a = turn + (k * Math.PI) / 4
      const d = k % 2 === 0 ? length : SPARKLE.spikeWidth
      ctx.lineTo(x + Math.sin(a) * d, y - Math.cos(a) * d)
    }
    ctx.fill()
  }
  ctx.fillStyle = tint
  if (kind !== 'sparkle') return disc(r, opacity)
  disc(SPARKLE.halo, opacity * SPARKLE.haloOpacity)
  spikes(r, 0, opacity)
  spikes(r * SPARKLE.diagonal, Math.PI / 4, opacity * SPARKLE.diagonalOpacity)
  disc(SPARKLE.core, opacity)
}

/**
 * The realistic stars of the UI boxes and the owner login page, behind a flat
 * page (the Roadmap's Timeline, and the List view of Projects and Skills).
 * Their 3D views draw the same stars with src/three/realisticStars.js.
 *
 * @param {object} props
 * @param {import('react').MutableRefObject<(() => { x: number, y: number, inner: number, outer: number, strength: number } | null) | null>} [props.clearing]
 *        A circle of the window to leave empty, where something else draws the stars
 *        (the cover page's bent space). Asked for on every frame.
 */
export default function RealisticStarfield({ clearing }) {
  const ref = useRef(/** @type {HTMLCanvasElement | null} */ (null))

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return undefined
    const still = prefersReducedMotion()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    // The dust never twinkles, so it's painted once and then only scrolled.
    const dust = document.createElement('canvas')
    let bright = []
    let raf = 0
    let w = 0
    let h = 0

    const draw = (ms) => {
      const t = ms / 1000
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalAlpha = 1
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      const scroll = still ? 0 : Math.round((t * 1.5 * dpr) % dust.height)
      ctx.drawImage(dust, 0, -scroll)
      if (scroll) ctx.drawImage(dust, 0, dust.height - scroll)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      for (const s of bright) {
        if (still) {
          paintStar(ctx, s, s.x, s.y)
          continue
        }
        const twinkle = 0.82 + 0.18 * Math.sin(t * (1.2 + 2.5 * s.rand) + s.rand * 50)
        // Rise slowly; leave and re-enter just outside the screen.
        const span = h + 40
        const y = ((((s.y + 20 - t * (2 + s.rand * 2)) % span) + span) % span) - 20
        paintStar(ctx, { ...s, opacity: s.opacity * twinkle }, s.x, y)
      }
      const gap = clearing?.current?.()
      if (!gap || gap.strength <= 0) return
      const hole = ctx.createRadialGradient(gap.x, gap.y, gap.inner, gap.x, gap.y, gap.outer)
      hole.addColorStop(0, '#000')
      hole.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.globalAlpha = gap.strength
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = hole
      ctx.beginPath()
      ctx.arc(gap.x, gap.y, gap.outer, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'
    }

    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = dust.width = Math.round(w * dpr)
      canvas.height = dust.height = Math.round(h * dpr)
      const dustCtx = dust.getContext('2d')
      dustCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
      bright = []
      for (let i = Math.round(w * h * STARS_PER_PX); i > 0; i--) {
        const star = randomStar()
        // On half pixels, so the smallest stars stay crisp.
        const x = Math.floor(Math.random() * w) + 0.5
        const y = Math.floor(Math.random() * h) + 0.5
        if (star.kind === 'dust') paintStar(dustCtx, star, x, y)
        else bright.push({ ...star, x, y, rand: Math.random() })
      }
      draw(performance.now())
    }

    const loop = (ms) => {
      draw(ms)
      raf = requestAnimationFrame(loop)
    }

    resize()
    window.addEventListener('resize', resize)
    // With a clearing the stars are redrawn even when still, as it moves with the page.
    if (!still || clearing) raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [clearing])

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 -z-10 h-full w-full" aria-hidden="true" />
}
