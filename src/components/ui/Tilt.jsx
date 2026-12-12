import { useEffect, useRef } from 'react'

/** Cards only tilt for a mouse that can hover (not on touch screens). */
const hasMouse = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * With "reduce motion" on, the tilt is a third as strong (about 2° on a normal card)
 * and settles quickly instead of gliding, so it's a slight response to the pointer
 * rather than real movement.
 */
const GENTLE = 1 / 3

/**
 * Wraps a card so it leans gently toward the mouse while the pointer is over it,
 * and eases back when it leaves.
 *
 * The tilt is on this wrapper, not the card, so it never fights the card's own
 * hover lift, transitions or entrance animation. It's off on touch screens, gentler
 * with "reduce motion", and it only animates while the pointer is over the card
 * or the card is settling back: one style update per frame, nothing when idle.
 *
 * @param {object} props
 * @param {number} [props.max]  Largest lean, in degrees (wide cards want less).
 * @param {string} [props.className]
 * @param {import('react').ReactNode} props.children
 */
export default function Tilt({ max = 6, className = '', children }) {
  const ref = useRef(/** @type {HTMLDivElement | null} */ (null))

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    let frame = 0
    let hovering = false
    let pointerX = 0
    let pointerY = 0
    // Current and target lean, in degrees.
    let x = 0
    let y = 0
    let toX = 0
    let toY = 0
    // Strength and follow speed, set when the pointer arrives (so a change to the
    // "reduce motion" setting applies from the next hover).
    let lean = max
    let ease = 0.18

    const step = () => {
      frame = 0
      if (hovering) {
        // Where the pointer is on the card, from -0.5 to 0.5 each way.
        const r = el.getBoundingClientRect()
        const px = Math.min(0.5, Math.max(-0.5, (pointerX - r.left) / r.width - 0.5))
        const py = Math.min(0.5, Math.max(-0.5, (pointerY - r.top) / r.height - 0.5))
        // Lean toward the pointer: the side under it comes forward.
        toX = py * 2 * lean
        toY = -px * 2 * lean
      }
      // Ease toward the target, so it follows smoothly and settles back softly.
      x += (toX - x) * ease
      y += (toY - y) * ease
      const settled = !hovering && Math.abs(x) < 0.02 && Math.abs(y) < 0.02
      if (settled) {
        // Flat again: drop the transform so the text is drawn crisp.
        x = y = 0
        el.style.transform = ''
        return
      }
      const depth = Math.max(800, el.offsetWidth * 2)
      el.style.transform = `perspective(${depth}px) rotateX(${x.toFixed(2)}deg) rotateY(${y.toFixed(2)}deg)`
      frame = requestAnimationFrame(step)
    }
    const run = () => {
      if (!frame) frame = requestAnimationFrame(step)
    }

    const onEnter = (e) => {
      if (!hasMouse()) return
      const gentle = reducedMotion()
      lean = gentle ? max * GENTLE : max
      ease = gentle ? 0.5 : 0.18
      hovering = true
      pointerX = e.clientX
      pointerY = e.clientY
      run()
    }
    const onMove = (e) => {
      if (!hovering) return
      pointerX = e.clientX
      pointerY = e.clientY
      run()
    }
    const onLeave = () => {
      if (!hovering) return
      hovering = false
      toX = toY = 0
      run()
    }

    el.addEventListener('pointerenter', onEnter)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('pointerenter', onEnter)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerleave', onLeave)
      el.style.transform = ''
    }
  }, [max])

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}
