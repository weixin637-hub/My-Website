import { useEffect, useRef, useState } from 'react'
import { motion, useMotionValue, useMotionValueEvent } from 'framer-motion'
import { BlackHoleScene } from './blackHoleScene'
import { hasWebGL, prefersReducedMotion } from '../../utils/webgl'

const PULL = 70 // how far to pull the hole down (pointer travel, px) before letting go opens it
const PULL_SCRUB = 320 // px of pull that would play the first 40% of the plunge

/**
 * What the page can do to the portal while you drag the card back into it.
 * @typedef {{ scrub: (open: number) => void, release: (open: boolean) => void }} PortalControl
 */

/**
 * The admin login's black hole. Dormant, it hangs edge-on above the page;
 * pull it down and let go (or click it, or press Enter / Space on it) and the
 * view plunges through its disk and settles on a magenta portal behind the
 * sign-in card. Pulling plays the start of the plunge under your finger.
 * The page closes it again (Escape, a click on empty space, or dragging the
 * card back up, which plays the plunge backwards through `controlRef`).
 *
 * @param {{
 *   lit: boolean,
 *   onToggle: () => void,
 *   mood: import('./blackHoleScene').HoleMood,
 *   moodKey: number,
 *   stageRef: import('react').RefObject<HTMLElement | null>,
 *   handleRef?: import('react').Ref<HTMLButtonElement>,
 *   controlRef?: import('react').RefObject<PortalControl | null>,
 * }} props  `moodKey` changes to replay a mood (a second wrong password).
 */
export default function BlackHolePortal({ lit, onToggle, mood, moodKey, stageRef, handleRef, controlRef }) {
  const canvasRef = useRef(/** @type {HTMLCanvasElement | null} */ (null))
  const slotRef = useRef(/** @type {HTMLDivElement | null} */ (null))
  const sceneRef = useRef(/** @type {BlackHoleScene | null} */ (null))
  const litRef = useRef(lit)
  const dragEndAt = useRef(0)
  const opening = useRef(false) // let go past the threshold: the plunge carries on by itself
  const [failed, setFailed] = useState(() => !hasWebGL())
  const y = useMotionValue(0)

  useMotionValueEvent(y, 'change', (v) => {
    const scene = sceneRef.current
    if (!scene) return
    scene.setPull(v)
    if (!litRef.current && !opening.current) scene.scrub(Math.min(0.4, (v / PULL_SCRUB) * 0.4))
  })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || failed) return undefined
    /** @type {BlackHoleScene} */
    let scene
    try {
      scene = new BlackHoleScene(canvas, {
        reducedMotion: prefersReducedMotion(),
        anchor: () => {
          const slot = slotRef.current?.getBoundingClientRect()
          const stage = stageRef.current?.getBoundingClientRect()
          return {
            dormant: slot ? { x: slot.left + slot.width / 2, y: slot.top + slot.height / 2 } : { x: 0, y: 0 },
            open: stage ? { x: stage.left + stage.width / 2, y: stage.top + stage.height / 2 } : { x: 0, y: 0 },
          }
        },
      })
    } catch {
      setFailed(true)
      return undefined
    }
    scene.snap(litRef.current)
    sceneRef.current = scene
    if (controlRef) controlRef.current = { scrub: (v) => scene.scrub(v), release: (on) => scene.setOpen(on) }
    scene.resize()

    const update = () => scene.setRunning(!document.hidden)
    update()
    const onResize = () => scene.resize()
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', update)
      scene.dispose()
      sceneRef.current = null
      if (controlRef) controlRef.current = null
    }
  }, [failed, stageRef, controlRef])

  useEffect(() => {
    if (litRef.current === lit) return
    litRef.current = lit
    opening.current = false
    sceneRef.current?.setOpen(lit)
  }, [lit])

  useEffect(() => {
    sceneRef.current?.setMood(mood)
  }, [mood, moodKey])

  return (
    <>
      <canvas ref={canvasRef} className="black-hole-canvas" aria-hidden="true" />
      {failed && <div className="black-hole-fallback" data-lit={lit} aria-hidden="true" />}

      <div ref={slotRef} className="black-hole-slot" data-lit={lit} inert={lit}>
        <motion.button
          ref={handleRef}
          type="button"
          className="black-hole-handle"
          style={{ y }}
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0.05, bottom: 0.85 }}
          dragSnapToOrigin
          dragTransition={{ bounceStiffness: 420, bounceDamping: 16 }}
          onDragEnd={(_, info) => {
            dragEndAt.current = performance.now()
            if (info.offset.y > PULL) {
              opening.current = true
              onToggle()
            } else sceneRef.current?.setOpen(false)
          }}
          onClick={() => {
            // A drag ends with a click in some browsers; the drag already decided.
            if (performance.now() - dragEndAt.current < 300) return
            onToggle()
          }}
          aria-pressed={lit}
          aria-label="Pull the black hole to show sign-in"
        />
      </div>
    </>
  )
}
