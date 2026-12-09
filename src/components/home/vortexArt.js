// @ts-check
import { LoopingArt, makeStars, paintStars, pickWeighted } from './loopingArt'

/*
 * Thumbnail for the "My Projects" card: a small version of the Projects
 * page's vortex. An hourglass of twisted light strands turns slowly, streaks
 * of light run along the strands, and a glowing orange ball of dots (with a
 * few white project nodes inside) breathes at the waist.
 */

/** Strand colours, as on the Projects page. */
/** @type {[string, number][]} */
const STRAND_COLORS = [
  ['255,226,160', 0.55],
  ['255,244,220', 0.25],
  ['200,255,158', 0.1],
  ['255,159,208', 0.1],
]
const SEGS = 36
const WAIST = 0.2 // waist radius, as a share of the box height
const FLARE = 5.5 // how quickly the hourglass widens (wide enough to fill the card)
const TILT = 0.16 // how far we look down on it (flattens the circles into ellipses)

export class VortexArt extends LoopingArt {
  /** @param {HTMLCanvasElement} canvas @param {{ reducedMotion?: boolean, strands?: number }} [opts] */
  constructor(canvas, { reducedMotion = false, strands = 130 } = {}) {
    super(canvas, { reducedMotion })
    this.strands = Array.from({ length: strands }, (_, i) => ({
      a0: Math.random() * Math.PI * 2,
      dir: i % 2 ? 1 : -1,
      twist: 1.9 + Math.random() * 0.6,
      scale: 1 + (Math.random() - 0.5) * 0.12,
      color: pickWeighted(STRAND_COLORS),
      phase: Math.random(),
    }))
    // Dots on the orange ball (even spread over a sphere).
    const n = 320
    const golden = Math.PI * (3 - Math.sqrt(5))
    this.ball = Array.from({ length: n }, (_, i) => {
      const y = 1 - (i / (n - 1)) * 2
      const r = Math.sqrt(1 - y * y)
      return { x: Math.cos(golden * i) * r, y, z: Math.sin(golden * i) * r }
    })
    this.nodes = Array.from({ length: 4 }, () => ({ x: (Math.random() - 0.5) * 0.9, y: (Math.random() - 0.5) * 0.9, phase: Math.random() * 6 }))
    this.stars = makeStars(60)
  }

  /** @param {CanvasRenderingContext2D} ctx @param {number} w @param {number} h @param {number} t */
  paint(ctx, w, h, t) {
    paintStars(ctx, this.stars, w, h, t)
    const cx = w / 2
    const cy = h / 2
    const waist = h * WAIST
    const half = h * 0.62 // the strands run off the top and bottom of the box
    const spin = t * 0.25

    /** @param {(typeof this.strands)[number]} s @param {number} u -1..1 along the strand */
    const point = (s, u) => {
      const r = waist * Math.sqrt(1 + (u * FLARE) ** 2) * s.scale
      const a = s.a0 + s.dir * s.twist * u + spin
      const z = Math.sin(a)
      return { x: cx + Math.cos(a) * r, y: cy + u * half + z * r * TILT, z }
    }

    // Strands: the far half dim, the near half brighter (one path per colour and side).
    ctx.lineWidth = 0.7
    for (const [color] of STRAND_COLORS) {
      for (const front of [false, true]) {
        ctx.beginPath()
        for (const s of this.strands) {
          if (s.color !== color) continue
          let prev = point(s, -1)
          for (let k = 1; k <= SEGS; k++) {
            const p = point(s, -1 + (2 * k) / SEGS)
            if (p.z > 0 === front) {
              ctx.moveTo(prev.x, prev.y)
              ctx.lineTo(p.x, p.y)
            }
            prev = p
          }
        }
        ctx.strokeStyle = `rgb(${color})`
        ctx.globalAlpha = front ? 0.32 : 0.12
        ctx.stroke()
      }
    }

    // Streaks of light running along the strands.
    ctx.lineWidth = 1.2
    for (const s of this.strands) {
      const head = -1 + 2 * ((t * 0.12 + s.phase) % 1)
      let prev = point(s, head)
      for (let k = 1; k <= 4; k++) {
        const p = point(s, head - k * 0.035)
        ctx.globalAlpha = (0.85 - k * 0.18) * (prev.z > 0 ? 1 : 0.45)
        ctx.strokeStyle = `rgb(${s.color})`
        ctx.beginPath()
        ctx.moveTo(prev.x, prev.y)
        ctx.lineTo(p.x, p.y)
        ctx.stroke()
        prev = p
      }
    }

    // The orange ball at the waist, breathing gently.
    const R = waist * 1.05 * (1 + Math.sin(t * 1.6) * 0.04)
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.4)
    halo.addColorStop(0, 'rgba(255,150,50,0.85)')
    halo.addColorStop(0.35, 'rgba(255,120,30,0.38)')
    halo.addColorStop(1, 'rgba(255,100,10,0)')
    ctx.globalAlpha = 1
    ctx.fillStyle = halo
    ctx.fillRect(cx - R * 2.4, cy - R * 2.4, R * 4.8, R * 4.8)

    const turn = t * 0.5
    const cosT = Math.cos(turn)
    const sinT = Math.sin(turn)
    for (const front of [false, true]) {
      ctx.beginPath()
      for (const d of this.ball) {
        const x = d.x * cosT + d.z * sinT
        const z = -d.x * sinT + d.z * cosT
        if (z > 0 !== front) continue
        const px = cx + x * R
        const py = cy + d.y * R
        ctx.moveTo(px + 1.1, py)
        ctx.arc(px, py, 1.1, 0, Math.PI * 2)
      }
      ctx.fillStyle = '#ffa24a'
      ctx.globalAlpha = front ? 1 : 0.45
      ctx.fill()
    }

    // A few white project nodes twinkling inside the ball.
    ctx.fillStyle = '#ffffff'
    for (const n of this.nodes) {
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(t * 2.2 + n.phase)
      ctx.beginPath()
      ctx.arc(cx + n.x * R, cy + n.y * R, 1.6, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}
