// @ts-check
/** Small random helpers for scattering particles. */

/** Uniform random number between a and b. @param {number} a @param {number} b */
export const randRange = (a, b) => a + Math.random() * (b - a)

/** Roughly bell-shaped random number, about -1..1 and centred on 0. */
export const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5
