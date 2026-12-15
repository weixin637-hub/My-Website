// @ts-check
/*
 * The recipe for the site's realistic stars: the same three kinds, sizes and
 * tints as the star tiles inside the UI boxes (scripts/make-star-tiles.mjs; if
 * you change one, change the other), spread as thinly as on the owner login
 * page. Used by the 3D scenes (src/three/realisticStars.js) and the flat pages
 * (src/components/RealisticStarfield.jsx), so the stars match everywhere.
 */

/** @typedef {'dust' | 'dot' | 'sparkle'} StarKind */
/**
 * @typedef {object} Star
 * @property {StarKind} kind
 * @property {number} r        Radius in CSS px (for a sparkle: the length of its long spikes).
 * @property {number} opacity
 * @property {string} tint
 */

/** Stars per square CSS pixel: as many as you can count on the login page. */
const DENSITY = /** @type {const} */ ({ dust: 7.4e-4, dot: 8.2e-5, sparkle: 2.2e-5 })
export const STARS_PER_PX = DENSITY.dust + DENSITY.dot + DENSITY.sparkle

/** A sparkle's fixed measurements, in CSS px or as a share of its long spikes. */
export const SPARKLE = /** @type {const} */ ({ core: 1.35, halo: 3, haloOpacity: 0.18, spikeWidth: 0.5, diagonal: 0.42, diagonalOpacity: 0.55 })

/** White, blue-white, peach, pink. @type {[string, number][]} */
const TINTS = [['#ffffff', 5], ['#dbe6ff', 2], ['#ffe4c8', 1.5], ['#ffd3ea', 1.5]]
/** @type {[string, number][]} */
const SPARKLE_TINTS = [['#ffffff', 2], ['#dbe6ff', 1], ['#ffe4c8', 1]]
/** Dust is mostly the smallest size. @type {[number, number][]} */
const DUST_RADII = [[0.55, 7], [0.8, 2.5], [1.05, 0.5]]

/** @template T @param {[T, number][]} list @returns {T} */
function pick(list) {
  let x = Math.random() * list.reduce((sum, [, weight]) => sum + weight, 0)
  for (const [value, weight] of list) if ((x -= weight) < 0) return value
  return list[0][0]
}

/** @param {StarKind} kind @returns {Star} */
export function makeStar(kind) {
  if (kind === 'sparkle') return { kind, r: 7 + Math.random() * 5, opacity: 1, tint: pick(SPARKLE_TINTS) }
  if (kind === 'dot') return { kind, r: 0.95 + Math.random() * 0.4, opacity: 1, tint: pick(TINTS) }
  const r = pick(DUST_RADII)
  return { kind, r, opacity: r > 0.6 ? 0.6 + Math.random() * 0.4 : 0.3 + Math.random() * 0.45, tint: pick(TINTS) }
}

/** One star of a random kind, in the right proportions. */
export function randomStar() {
  return makeStar(pick(/** @type {[StarKind, number][]} */ (Object.entries(DENSITY))))
}
