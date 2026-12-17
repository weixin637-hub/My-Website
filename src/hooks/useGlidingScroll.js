// @ts-check
import { useEffect } from 'react'
import Lenis from 'lenis'
import { prefersReducedMotion } from '../utils/webgl'

/**
 * How much of the remaining distance is covered each frame (at 60 fps). Lower
 * glides for longer after the wheel stops; higher stops sooner.
 */
const GLIDE = 0.065

/**
 * Makes the page glide: the mouse wheel sets where it's heading, and it eases
 * there, so it drifts to a stop instead of halting with the wheel. For as long as
 * the calling page is open.
 *
 * Phones and tablets keep their own built-in glide, and with "reduce motion" on,
 * scrolling is left alone.
 */
export function useGlidingScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return undefined
    const lenis = new Lenis({
      lerp: GLIDE,
      autoRaf: true,
      // A pop-up scrolls by itself, and the page behind it stays put.
      prevent: () => document.querySelector('[aria-modal="true"]') !== null,
    })
    // A key press (Home, Page Down, Tab…) may scroll too, so it ends any glide
    // in progress; otherwise the glide would pull the page back.
    const settle = () => {
      if (!lenis.isScrolling) return
      lenis.stop()
      lenis.start()
    }
    window.addEventListener('keydown', settle)
    return () => {
      window.removeEventListener('keydown', settle)
      lenis.destroy()
    }
  }, [])
}
