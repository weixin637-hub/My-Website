// @ts-check
import { gauss } from '../../three/random'

/*
 * A small tilted spiral galaxy drawn with crisp dots on a 2D canvas, for the
 * "My Certifications" card on the Home page. The canvas is sized for the
 * screen's pixel density so every dot stays sharp. It only animates while
 * the card is on screen and the tab is visible.
 */

/** Colour stops from the core outward: gold, orange, pink, magenta, purple, blue, cyan. */
/** @type {[number, number[]][]} */
const STOPS = [
  [0, [255, 244, 200]],
  [0.1, [255, 210, 122]],
  [0.22, [255, 138, 92]],
  [0.36, [255, 95, 168]],
  [0.5, [229, 92, 224]],
  [0.65, [163, 92, 245]],
  [0.8, [97, 112, 245]],
  [1, [71, 198, 242]],
]
const BINS = 24
const TILT = -0.32 // how far the galaxy is turned on screen, in radians
const SQUASH = 0.5 // how flat it looks: 1 would be face-on
const ARM_TWIST = 3.4 // how tightly the two arms wind
const SPEED = 0.1 // spin in radians per second (about one turn a minute)

/** @param {number} t 0..1 */
function colourAt(t) {
  let i = 1
  while (i < STOPS.length - 1 && STOPS[i][0] < t) i++
  const [t0, c0] = STOPS[i - 1]
  const [t1, c1] = STOPS[i]
  const k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)))
  return c0.map((v, j) => Math.round(v + (c1[j] - v) * k))
}
const PALETTE = Array.from({ length: BINS }, (_, i) => colourAt(i / (BINS - 1)))

/** Soft white glow sprite for the few bright stars, drawn at device resolution. @param {number} px */
function makeSparkle(px) {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'))
  const h = px / 2
  const grad = g.createRadialGradient(h, h, 0, h, h, h)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.18, 'rgba(255,255,255,0.9)')
  grad.addColorStop(0.4, 'rgba(220,210,255,0.25)')
  grad.addColorStop(1, 'rgba(220,210,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, px, px)
  return c
}

/** @typedef {{ r: number, a: number, size: number, bin: number, bright: boolean }} Dot */

export class SpiralGalaxy {
  /** @param {HTMLCanvasElement} canvas @param {{ count?: number, reducedMotion?: boolean }} [opts] */
  constructor(canvas, { count = 3000, reducedMotion = false } = {}) {
    this.canvas = canvas
    this.ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'))
    this.speed = reducedMotion ? SPEED * 0.4 : SPEED
    this.boost = 1 // eased toward boostTarget; the card speeds the spin up on hover
    this.boostTarget = 1
    this.angle = 0
    this.time = 0
    this.last = 0
    this.raf = 0
    this.running = false
    this.dpr = 1
    this.w = 0
    this.h = 0
    /** @type {HTMLCanvasElement | null} */
    this.sparkle = null
    /** @type {Dot[]} */
    this.dots = []
    /** @type {{ x: number, y: number, size: number, phase: number }[]} */
    this.stars = []
    this.build(count)
    this.frame = this.frame.bind(this)
  }

  /** @param {number} count */
  build(count) {
    const dots = this.dots
    /** @param {number} r @param {number} a @param {number} size @param {number} jitter */
    const add = (r, a, size, jitter) => {
      const t = Math.min(1, Math.max(0, r + gauss() * jitter))
      dots.push({ r, a, size, bin: Math.round(t * (BINS - 1)), bright: false })
    }
    // Dense golden core.
    for (let i = 0; i < count * 0.14; i++) add(Math.abs(gauss()) * 0.2, Math.random() * Math.PI * 2, 0.6 + Math.random() * 0.45, 0.03)
    // Two spiral arms.
    for (let i = 0; i < count * 0.68; i++) {
      const r = 0.06 + Math.pow(Math.random(), 1.25) * 0.94
      const arm = i % 2
      const spread = 0.8 * (1 - 0.35 * r)
      const a = arm * Math.PI + r * ARM_TWIST + gauss() * spread
      add(Math.min(1, Math.max(0.02, r + gauss() * 0.08)), a, 0.55 + Math.random() * 0.5, 0.07)
    }
    // Fainter haze between the arms.
    for (let i = 0; i < count * 0.18; i++) add(0.08 + Math.pow(Math.random(), 0.8) * 0.92, Math.random() * Math.PI * 2, 0.5 + Math.random() * 0.4, 0.08)
    // A handful of bright white stars that turn with the galaxy.
    for (let i = 0; i < 7; i++) dots.push({ r: 0.2 + Math.random() * 0.7, a: Math.random() * Math.PI * 2, size: 1, bin: 0, bright: true })
    // Background stars that stay still and twinkle.
    for (let i = 0; i < 70; i++) this.stars.push({ x: Math.random(), y: Math.random(), size: 0.45 + Math.random() * 0.6, phase: Math.random() * Math.PI * 2 })
  }

  /** Match the canvas to its on-screen size at the device's pixel density. */
  resize() {
    const rect = this.canvas.getBoundingClientRect()
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.w = rect.width
    this.h = rect.height
    this.canvas.width = Math.max(1, Math.round(rect.width * this.dpr))
    this.canvas.height = Math.max(1, Math.round(rect.height * this.dpr))
    this.sparkle = makeSparkle(Math.round(14 * this.dpr))
    this.draw()
  }

  /** @param {boolean} on */
  setRunning(on) {
    if (on === this.running) return
    this.running = on
    if (on) {
      this.last = performance.now()
      this.raf = requestAnimationFrame(this.frame)
    } else cancelAnimationFrame(this.raf)
  }

  /** @param {boolean} on */
  setHover(on) {
    this.boostTarget = on ? 3 : 1
  }

  /** @param {number} now */
  frame(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    this.boost += (this.boostTarget - this.boost) * Math.min(1, dt * 3)
    this.angle -= dt * this.speed * this.boost
    this.time += dt
    this.draw()
    if (this.running) this.raf = requestAnimationFrame(this.frame)
  }

  draw() {
    const { ctx, dpr, w, h } = this
    if (!w || !h) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'

    // Background stars.
    ctx.fillStyle = '#ffffff'
    for (const s of this.stars) {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(this.time * 1.3 + s.phase)
      ctx.beginPath()
      ctx.arc(s.x * w, s.y * h, s.size, 0, Math.PI * 2)
      ctx.fill()
    }

    // Fit the tilted, flattened disc inside the box with a small margin.
    const cosT = Math.cos(TILT)
    const sinT = Math.sin(TILT)
    const halfW = Math.sqrt(cosT * cosT + SQUASH * SQUASH * sinT * sinT)
    const halfH = Math.sqrt(sinT * sinT + SQUASH * SQUASH * cosT * cosT)
    const scale = Math.min((w / 2 - 6) / halfW, (h / 2 + 4) / halfH)
    const cx = w / 2
    const cy = h / 2

    // Core glow behind the dots.
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 0.32)
    glow.addColorStop(0, 'rgba(255,240,200,0.7)')
    glow.addColorStop(0.3, 'rgba(255,170,110,0.18)')
    glow.addColorStop(1, 'rgba(255,120,160,0)')
    ctx.globalAlpha = 1
    ctx.fillStyle = glow
    ctx.beginPath()
    ctx.ellipse(cx, cy, scale * 0.32, scale * 0.32 * (0.45 + 0.55 * SQUASH), TILT, 0, Math.PI * 2)
    ctx.fill()

    /** @type {number[][]} */
    const byBin = Array.from({ length: BINS }, () => [])
    /** @type {number[]} */
    const bright = []
    for (const d of this.dots) {
      const a = d.a + this.angle
      const x = Math.cos(a) * d.r
      const y = Math.sin(a) * d.r * SQUASH
      const sx = cx + (x * cosT - y * sinT) * scale
      const sy = cy + (x * sinT + y * cosT) * scale
      if (d.bright) bright.push(sx, sy)
      else byBin[d.bin].push(sx, sy, d.size)
    }
    // One fill per colour keeps this cheap: about 2,000 dots in a few dozen draw calls.
    for (let b = 0; b < BINS; b++) {
      const list = byBin[b]
      if (!list.length) continue
      const [r, g, bl] = PALETTE[b]
      ctx.globalAlpha = b > BINS * 0.85 ? 0.75 : 0.9
      ctx.fillStyle = `rgb(${r},${g},${bl})`
      ctx.beginPath()
      for (let i = 0; i < list.length; i += 3) {
        ctx.moveTo(list[i] + list[i + 2], list[i + 1])
        ctx.arc(list[i], list[i + 1], list[i + 2], 0, Math.PI * 2)
      }
      ctx.fill()
    }

    // Bright stars on top.
    if (this.sparkle) {
      ctx.globalAlpha = 1
      for (let i = 0; i < bright.length; i += 2) ctx.drawImage(this.sparkle, bright[i] - 7, bright[i + 1] - 7, 14, 14)
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
  }

  dispose() {
    this.setRunning(false)
  }
}
