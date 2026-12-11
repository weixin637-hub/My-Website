import { useEffect, useRef, useState } from 'react'
import { hasWebGL, prefersReducedMotion } from '../utils/webgl'
import Starfield from './Starfield'

/**
 * Fixed full-screen background for the Home page: the scroll-driven cosmic
 * particle morph. three.js is loaded on demand so the Home page's first paint
 * stays light; the plain starfield shows until it's ready (or if WebGL is missing).
 */
export default function CosmicBackground() {
  const ref = useRef(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!hasWebGL()) return
    let scene = null
    let cancelled = false
    import('../three/CosmicMorph')
      .then(({ CosmicMorph }) => {
        if (cancelled || !ref.current) return
        scene = new CosmicMorph(ref.current, { reducedMotion: prefersReducedMotion() })
        setReady(true)
      })
      .catch((err) => {
        // Download or WebGL start-up failed: the plain starfield stays as the background.
        console.error('[CosmicBackground] Animated background unavailable:', err)
      })
    return () => {
      cancelled = true
      scene?.dispose()
    }
  }, [])

  return (
    <>
      {!ready && <Starfield />}
      <div
        ref={ref}
        className={`pointer-events-none fixed inset-0 -z-10 transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}
        aria-hidden="true"
      />
      {/* The cover page's palette glowing in from the corners over the galaxy (see scene-labels.css). */}
      <div className="scene-palette-glow pointer-events-none fixed inset-0 -z-10" aria-hidden="true" />
    </>
  )
}
