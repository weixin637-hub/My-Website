// @ts-check
/*
 * Shared engine for the animated 2D thumbnails on the Home page's explore
 * cards. The canvas is sized for the screen's pixel density so everything
 * stays sharp, it only animates while the card is on screen and the tab is
 * visible, and it speeds up while the card is hovered. Subclasses implement
 * `paint(ctx, w, h, t)`.
 */
export class LoopingArt {
  /** @param {HTMLCanvasElement} canvas @param {{ reducedMotion?: boolean, hoverBoost?: number }} [opts] */
  constructor(canvas, { reducedMotion = false, hoverBoost = 2.5 } = {}) {
    this.canvas = canvas
    this.ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'))
    this.speed = reducedMotion ? 0.4 : 1
    this.hoverBoost = hoverBoost
    this.boost = 1 // eased toward boostTarget
    this.boostTarget = 1
    this.time = 0
    this.last = 0
    this.raf = 0
    this.running = false
    this.dpr = 1
    this.w = 0
    this.h = 0
    this.frame = this.frame.bind(this)
  }

  /** Match the canvas to its on-screen size at the device's pixel density. */
  resize() {
    const rect = this.canvas.getBoundingClientRect()
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.w = rect.width
    this.h = rect.height
    this.canvas.width = Math.max(1, Math.round(rect.width * this.dpr))
    this.canvas.height = Math.max(1, Math.round(rect.height * this.dpr))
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
    this.boostTarget = on ? this.hoverBoost : 1
  }

  /** @param {number} now */
  frame(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    this.boost += (this.boostTarget - this.boost) * Math.min(1, dt * 3)
    this.time += dt * this.speed * this.boost
    this.draw()
    if (this.running) this.raf = requestAnimationFrame(this.frame)
  }

  draw() {
    const { ctx, dpr, w, h } = this
    if (!w || !h) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    this.paint(ctx, w, h, this.time)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
  }

  /** Draw one frame. @param {CanvasRenderingContext2D} _ctx @param {number} _w @param {number} _h @param {number} _t */
  paint(_ctx, _w, _h, _t) {}

  dispose() {
    this.setRunning(false)
  }
}

/** Twinkling background stars at fixed spots (0..1 coordinates). @param {number} count */
export function makeStars(count) {
  return Array.from({ length: count }, () => ({
    x: Math.random(),
    y: Math.random(),
    size: 0.45 + Math.random() * 0.6,
    phase: Math.random() * Math.PI * 2,
  }))
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number, size: number, phase: number }[]} stars
 * @param {number} w @param {number} h @param {number} t
 */
export function paintStars(ctx, stars, w, h, t) {
  ctx.fillStyle = '#ffffff'
  for (const s of stars) {
    ctx.globalAlpha = 0.3 + 0.28 * Math.sin(t * 1.3 + s.phase)
    ctx.beginPath()
    ctx.arc(s.x * w, s.y * h, s.size, 0, Math.PI * 2)
    ctx.fill()
  }
}

/**
 * Pick from weighted colours.
 * @template T
 * @param {[T, number][]} palette
 * @returns {T}
 */
export function pickWeighted(palette) {
  let r = Math.random()
  for (const [c, p] of palette) {
    if ((r -= p) <= 0) return c
  }
  return palette[0][0]
}
