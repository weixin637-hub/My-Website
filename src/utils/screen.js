// @ts-check
/**
 * Screen-shape helpers. A phone turned sideways is wide but very short, so
 * width alone can't tell it apart from a tablet or laptop.
 */

/**
 * "Short landscape": a phone held sideways. Keep in step with the `short:`
 * Tailwind variant in src/styles/theme.css and the menu height in base.css.
 */
export const SHORT_LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 500px)'

/** True while the screen is a phone held sideways. */
export function isShortLandscape() {
  return typeof window !== 'undefined' && window.matchMedia(SHORT_LANDSCAPE_QUERY).matches
}

/**
 * Phone-sized screen in either orientation: narrow, or short in landscape.
 * Used to pick lighter 3D settings (fewer particles) for phones.
 * @param {number} [width]
 * @param {number} [height]
 */
export function isSmallScreen(width = window.innerWidth, height = window.innerHeight) {
  return width < 768 || Math.min(width, height) < 500
}
