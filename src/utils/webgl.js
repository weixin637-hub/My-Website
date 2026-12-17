// @ts-check
/** @type {boolean | null} */
let cached = null

export function hasWebGL() {
  if (cached !== null) return cached
  try {
    const canvas = document.createElement('canvas')
    const gl = (window.WebGL2RenderingContext && canvas.getContext('webgl2')) || canvas.getContext('webgl')
    cached = !!gl
    // Only a test: free it, as browsers allow just a few of these at once.
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    cached = false
  }
  return cached
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
