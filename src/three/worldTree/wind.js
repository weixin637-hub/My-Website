// @ts-check
/*
 * How the world tree moves in the wind. The same sums twice: once for the graphics
 * card, which moves every twig, and once here, so the stars stay on their twigs.
 * If you change one, change the other.
 */

/** Moves a point of the tree. `born` is how far out it is, 0 (trunk) to 1 (tips); `gust` is 0 to about 1. */
export const windGlsl = /* glsl */ `
vec3 wind(vec3 p, float born, float t, float gust) {
  float high = max(p.y, 0.0) / 2.2;
  float lean = high * high;
  float twig = born * born * step(0.0, p.y);
  // The whole crown leans one way and back...
  p.x += lean * (0.05 * sin(t * 0.55) + 0.025 * sin(t * 1.27 + 1.0) + 0.09 * gust);
  p.z += lean * 0.04 * sin(t * 0.43 + 2.0);
  // ...a ripple rolls through it from left to right, and the twigs flutter as it passes.
  float roll = sin(t * 1.35 - p.x * 2.4 + p.z);
  p.y += twig * (0.026 + 0.03 * gust) * roll;
  p.x += twig * (0.014 + 0.03 * gust) * sin(t * 2.6 + p.y * 5.0 + p.z * 3.0) * (0.6 + 0.4 * roll);
  // The roots only stir.
  p.x += step(p.y, 0.0) * born * born * 0.01 * sin(t * 0.8 + p.x * 4.0);
  return p;
}
`

/**
 * @param {import('three').Vector3} p  Moved in place.
 * @param {number} born @param {number} t @param {number} gust
 */
export function wind(p, born, t, gust) {
  const { sin } = Math
  if (p.y < 0) {
    p.x += born * born * 0.01 * sin(t * 0.8 + p.x * 4)
    return p
  }
  const lean = (p.y / 2.2) ** 2
  const twig = born * born
  p.x += lean * (0.05 * sin(t * 0.55) + 0.025 * sin(t * 1.27 + 1) + 0.09 * gust)
  p.z += lean * 0.04 * sin(t * 0.43 + 2)
  const roll = sin(t * 1.35 - p.x * 2.4 + p.z)
  p.y += twig * (0.026 + 0.03 * gust) * roll
  p.x += twig * (0.014 + 0.03 * gust) * sin(t * 2.6 + p.y * 5 + p.z * 3) * (0.6 + 0.4 * roll)
  return p
}

/** Seconds between the pulses of light that rise from the roots to the leaves. */
export const PULSE_EVERY = 6.5

/** How strongly a pulse is lighting the very tips, 0..1. It leaves the root tips just as the last one reaches the leaves. @param {number} t */
export function pulseAtTips(t) {
  const f = (((t / PULSE_EVERY) % 1) + 1) % 1
  return Math.exp(-((Math.min(f, 1 - f) / 0.05) ** 2))
}
