import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../utils/webgl'

/** Lightweight 2D-canvas twinkling starfield used behind the regular pages. */
export default function Starfield({ density = 0.00018 }) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    const reduce = prefersReducedMotion()
    let stars = []
    let raf = 0
    let w = 0
    let h = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.round(w * h * density)
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.2 + 0.2,
        a: Math.random() * 0.6 + 0.2,
        s: Math.random() * 1.5 + 0.3,
        p: Math.random() * Math.PI * 2,
        hue: Math.random() < 0.25 ? 270 : Math.random() < 0.1 ? 30 : 250,
        v: Math.random() * 0.04 + 0.01,
      }))
      if (reduce) draw(0)
    }

    const draw = (t) => {
      ctx.clearRect(0, 0, w, h)
      for (const s of stars) {
        const tw = reduce ? 1 : 0.65 + 0.35 * Math.sin(t * 0.001 * s.s + s.p)
        if (!reduce) {
          s.y -= s.v
          if (s.y < -2) s.y = h + 2
        }
        ctx.beginPath()
        ctx.fillStyle = `hsla(${s.hue}, 80%, 88%, ${s.a * tw})`
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const loop = (t) => {
      draw(t)
      raf = requestAnimationFrame(loop)
    }

    resize()
    window.addEventListener('resize', resize)
    if (!reduce) raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [density])

  return <canvas ref={ref} className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true" />
}
