import * as THREE from 'three'

/**
 * Mouse / touch / wheel handling for the roadmap journey (PlanetJourney).
 *
 *  - Scroll wheel / trackpad / pinch: zoom out past the bubble and back in.
 *  - Click-and-drag (or swipe) left/right: travel between planets, with a
 *    flick carrying on to the next one.
 *  - Click (no drag) on a globe: travel to it and open its details.
 *
 * It only reads and drives the journey through these members:
 *   stages, targetP, clampP(v), zoomBy(amount), goTo(i), pick(event),
 *   onSelect(i), container.
 */
export class JourneyInput {
  /**
   * @param {HTMLCanvasElement} element  The journey's canvas.
   * @param {any} journey                The PlanetJourney it controls.
   */
  constructor(element, journey) {
    this.el = element
    this.journey = journey
    this.drag = null
    this.touches = new Map()
    this.pinch = null

    this.onWheel = this.onWheel.bind(this)
    this.onDown = this.onDown.bind(this)
    this.onMove = this.onMove.bind(this)
    this.onUp = this.onUp.bind(this)

    element.addEventListener('wheel', this.onWheel, { passive: false })
    element.addEventListener('pointerdown', this.onDown)
    window.addEventListener('pointermove', this.onMove)
    window.addEventListener('pointerup', this.onUp)
    window.addEventListener('pointercancel', this.onUp)
  }

  onWheel(e) {
    const j = this.journey
    if (!j.stages.length) return
    e.preventDefault()
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1
    // Scroll down = zoom out, scroll up = zoom in. Ctrl+wheel is a trackpad pinch.
    const speed = e.ctrlKey ? 0.006 : 0.0012
    j.zoomBy(e.deltaY * unit * speed)
  }

  onDown(e) {
    const j = this.journey
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (e.pointerType === 'touch') {
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (this.touches.size === 2) {
        // Second finger: switch from travelling to pinch-zooming.
        const [a, b] = [...this.touches.values()]
        this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }
        if (this.drag) j.targetP = j.clampP(Math.round(this.drag.startP))
        this.drag = null
        return
      }
    }
    this.drag = { x: e.clientX, y: e.clientY, startP: j.targetP, moved: 0, lastX: e.clientX, lastT: performance.now(), v: 0 }
    this.el.style.cursor = 'grabbing'
  }

  onMove(e) {
    const j = this.journey
    if (this.touches.has(e.pointerId)) {
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (this.pinch && this.touches.size >= 2) {
        const [a, b] = [...this.touches.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        // Fingers apart = zoom in, together = zoom out.
        j.zoomBy((this.pinch.d - d) * 0.004)
        this.pinch.d = d
        return
      }
    }
    if (!this.drag) {
      if (e.pointerType === 'mouse' && e.target === this.el) this.el.style.cursor = j.pick(e) != null ? 'pointer' : 'grab'
      return
    }
    const d = this.drag
    const dx = e.clientX - d.x
    d.moved = Math.max(d.moved, Math.hypot(dx, e.clientY - d.y))
    const now = performance.now()
    d.v = (e.clientX - d.lastX) / Math.max(1, now - d.lastT)
    d.lastX = e.clientX
    d.lastT = now
    // Dragging ~45% of the width moves one planet.
    const perPlanet = Math.max(220, j.container.clientWidth * 0.45)
    j.targetP = j.clampP(d.startP - dx / perPlanet)
  }

  onUp(e) {
    const j = this.journey
    if (this.touches.delete(e.pointerId) && this.pinch) {
      if (this.touches.size < 2) this.pinch = null
      return
    }
    const d = this.drag
    this.drag = null
    this.el.style.cursor = 'grab'
    if (!d) return
    if (d.moved < 6) {
      const hit = j.pick(e)
      if (hit != null) {
        j.goTo(hit)
        j.onSelect?.(hit)
      }
      return
    }
    // Flick carries momentum to the next planet; otherwise snap to the nearest.
    const recent = performance.now() - d.lastT < 80
    const fling = recent ? THREE.MathUtils.clamp(-d.v * 0.9, -1, 1) : 0
    j.targetP = j.clampP(Math.round(j.targetP + fling))
  }

  dispose() {
    this.el.removeEventListener('wheel', this.onWheel)
    this.el.removeEventListener('pointerdown', this.onDown)
    window.removeEventListener('pointermove', this.onMove)
    window.removeEventListener('pointerup', this.onUp)
    window.removeEventListener('pointercancel', this.onUp)
  }
}
