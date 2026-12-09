// @ts-check
import { LoopingArt, makeStars, paintStars, pickWeighted } from './loopingArt'

/*
 * Thumbnail for the "My Skills" card: a small version of the Skills page's
 * supernova. A blazing golden globe with no hard edge, gold lines pouring out
 * of it and curling round, comet trails swirling about it, rays bursting out,
 * and broken rings of fire orbiting further out, seen on a tilted plane.
 */

/** Line colours: golden, orange, yellow, bright yellow, white-hot. */
/** @type {[string, number][]} */
const GOLDS = [
  ['255,193,74', 0.32],
  ['255,154,46', 0.22],
  ['255,216,74', 0.24],
  ['255,240,138', 0.16],
  ['255,246,214', 0.06],
]
const SQUASH = 0.36 // how flat the disk looks (1 = face-on)
const SEGS = 16

export class SupernovaArt extends LoopingArt {
  /** @param {HTMLCanvasElement} canvas @param {{ reducedMotion?: boolean, lines?: number }} [opts] */
  constructor(canvas, { reducedMotion = false, lines = 170 } = {}) {
    super(canvas, { reducedMotion })
    this.streams = Array.from({ length: lines }, () => ({
      a0: Math.random() * Math.PI * 2,
      lift: (Math.random() - 0.5) * 2, // where on the globe it leaves (up or down)
      reach: 0.35 + Math.random() ** 0.8 * 0.65,
      twist: (0.8 + Math.random() * 2.2) * (Math.random() < 0.85 ? 1 : -1),
      phase: Math.random(),
      speed: (0.2 + Math.random() * 0.35) * (Math.random() < 0.8 ? 1 : -1),
      color: pickWeighted(GOLDS),
    }))
    this.swirls = Array.from({ length: 46 }, () => ({
      radius: 1.3 + Math.random() ** 1.3 * 2.2, // in globe radii
      phase: Math.random() * Math.PI * 2,
      speed: (0.6 + Math.random() * 0.9) * (Math.random() < 0.85 ? 1 : -1),
      arc: 0.5 + Math.random() * 0.8,
      color: pickWeighted(GOLDS),
    }))
    this.rays = Array.from({ length: 80 }, () => ({
      a: Math.random() * Math.PI * 2,
      phase: Math.random(),
      speed: 0.25 + Math.random() * 0.3,
      color: pickWeighted(GOLDS),
    }))
    // Fire rings: each a set of lit arcs (start angle, length) around a tilted ellipse.
    this.rings = [0.62, 0.78, 0.94].map((size, i) => {
      const arcs = []
      let a = Math.random() * 0.6
      while (a < Math.PI * 2 - 0.3) {
        const len = 0.25 + Math.random() * 0.7
        arcs.push([a, len])
        a += len + 0.15 + Math.random() * 0.5
      }
      return { size, arcs, tilt: [0.07, -0.05, 0.03][i], spin: [0.12, -0.09, 0.06][i] }
    })
    this.stars = makeStars(60)
  }

  /** @param {CanvasRenderingContext2D} ctx @param {number} w @param {number} h @param {number} t */
  paint(ctx, w, h, t) {
    paintStars(ctx, this.stars, w, h, t)
    const cx = w / 2
    const cy = h * 0.52
    const R = h * 0.17 * (1 + Math.sin(t * 2.15) * 0.04) // globe radius, breathing on the video's rhythm
    const outer = Math.min(w * 0.48, h * 1.6) // furthest ring, as a radius on the disk

    // Rings of fire: far halves first (behind the globe), near halves at the end.
    this.paintRings(ctx, cx, cy, outer, t, false)

    // Lines pouring out of the globe and curling into the disk.
    ctx.lineWidth = 0.7
    const streamPoint = (s, u) => {
      const r = R * 0.9 + (outer * s.reach - R * 0.9) * u
      const a = s.a0 + s.twist * u + t * 0.06
      return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * SQUASH - s.lift * R * 0.85 * (1 - u) ** 1.6 }
    }
    for (const [color] of GOLDS) {
      ctx.beginPath()
      for (const s of this.streams) {
        if (s.color !== color) continue
        const p0 = streamPoint(s, 0)
        ctx.moveTo(p0.x, p0.y)
        for (let k = 1; k <= SEGS; k++) {
          const p = streamPoint(s, k / SEGS)
          ctx.lineTo(p.x, p.y)
        }
      }
      ctx.strokeStyle = `rgb(${color})`
      ctx.globalAlpha = 0.3
      ctx.stroke()
    }
    // Bright streaks running along the lines (outwards, or back in).
    ctx.lineWidth = 1.1
    for (const s of this.streams) {
      const head = (((t * s.speed + s.phase) % 1) + 1) % 1
      const a = streamPoint(s, head)
      const b = streamPoint(s, Math.max(0, head - 0.07 * Math.sign(s.speed)))
      ctx.globalAlpha = 0.85 * (1 - head) ** 0.6
      ctx.strokeStyle = `rgb(${s.color})`
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
    }

    // Comet trails swirling round the globe: a bright head and a fading tail.
    ctx.lineWidth = 1
    for (const c of this.swirls) {
      const head = c.phase + t * c.speed
      const steps = 8
      for (let k = 0; k < steps; k++) {
        const a0 = head - (k / steps) * c.arc * Math.sign(c.speed)
        const a1 = head - ((k + 1) / steps) * c.arc * Math.sign(c.speed)
        const r = c.radius * R
        ctx.globalAlpha = 0.8 * (1 - k / steps) ** 1.5
        ctx.strokeStyle = `rgb(${c.color})`
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r * SQUASH)
        ctx.lineTo(cx + Math.cos(a1) * r, cy + Math.sin(a1) * r * SQUASH)
        ctx.stroke()
      }
    }

    // Rays bursting straight out of the globe.
    ctx.lineWidth = 0.8
    for (const ray of this.rays) {
      const life = (t * ray.speed + ray.phase) % 1
      const d0 = R * (0.9 + life * 3.2)
      const d1 = d0 + R * (0.3 + life * 0.8)
      const dx = Math.cos(ray.a)
      const dy = Math.sin(ray.a)
      ctx.globalAlpha = 0.7 * (1 - life) ** 1.3
      ctx.strokeStyle = `rgb(${ray.color})`
      ctx.beginPath()
      ctx.moveTo(cx + dx * d0, cy + dy * d0)
      ctx.lineTo(cx + dx * d1, cy + dy * d1)
      ctx.stroke()
    }

    // The globe: a yellow haze, then a white-hot centre melting into gold, with no hard edge.
    ctx.globalAlpha = 1
    const haze = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 3.2)
    haze.addColorStop(0, 'rgba(255,230,140,0.55)')
    haze.addColorStop(0.35, 'rgba(255,190,60,0.22)')
    haze.addColorStop(1, 'rgba(255,140,20,0)')
    ctx.fillStyle = haze
    ctx.fillRect(cx - R * 3.2, cy - R * 3.2, R * 6.4, R * 6.4)
    const globe = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.25)
    globe.addColorStop(0, 'rgba(255,255,250,1)')
    globe.addColorStop(0.35, 'rgba(255,246,200,0.95)')
    globe.addColorStop(0.65, 'rgba(255,208,74,0.75)')
    globe.addColorStop(0.85, 'rgba(255,154,24,0.3)')
    globe.addColorStop(1, 'rgba(255,140,20,0)')
    ctx.fillStyle = globe
    ctx.beginPath()
    ctx.arc(cx, cy, R * 1.25, 0, Math.PI * 2)
    ctx.fill()

    // Lens-flare spikes.
    for (const [angle, len] of [
      [0.5, 3.4],
      [-1.1, 2.4],
    ]) {
      const dx = Math.cos(angle) * R * len
      const dy = Math.sin(angle) * R * len
      const g = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy)
      g.addColorStop(0, 'rgba(255,220,150,0)')
      g.addColorStop(0.5, 'rgba(255,255,255,0.85)')
      g.addColorStop(1, 'rgba(255,220,150,0)')
      ctx.strokeStyle = g
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(cx - dx, cy - dy)
      ctx.lineTo(cx + dx, cy + dy)
      ctx.stroke()
    }

    this.paintRings(ctx, cx, cy, outer, t, true)
  }

  /**
   * Broken rings of fire: a wide faint glow plus a thin bright core.
   * @param {CanvasRenderingContext2D} ctx @param {number} cx @param {number} cy
   * @param {number} outer @param {number} t @param {boolean} near  Draw the near (lower) halves.
   */
  paintRings(ctx, cx, cy, outer, t, near) {
    for (const ring of this.rings) {
      const rx = outer * ring.size
      const ry = rx * SQUASH
      const turn = t * ring.spin
      for (const [width, alpha, color] of [
        [5, 0.16, '255,90,0'],
        [1.6, 0.9, '255,140,40'],
      ]) {
        ctx.lineWidth = /** @type {number} */ (width)
        ctx.globalAlpha = /** @type {number} */ (alpha)
        ctx.strokeStyle = `rgb(${color})`
        ctx.beginPath()
        for (const [start, len] of ring.arcs) {
          // Split each arc at the ellipse's sides, so near and far halves are drawn separately.
          const steps = 14
          let open = false
          for (let k = 0; k <= steps; k++) {
            const a = start + turn + (len * k) / steps
            const isNear = Math.sin(a) > 0
            if (isNear !== near) {
              open = false
              continue
            }
            const x = cx + Math.cos(a) * rx * Math.cos(ring.tilt) - Math.sin(a) * ry * Math.sin(ring.tilt)
            const y = cy + Math.cos(a) * rx * Math.sin(ring.tilt) + Math.sin(a) * ry * Math.cos(ring.tilt)
            if (open) ctx.lineTo(x, y)
            else ctx.moveTo(x, y)
            open = true
          }
        }
        ctx.stroke()
      }
    }
  }
}
