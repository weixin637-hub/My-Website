// @ts-check
/**
 * Page colour palettes. Each page (and each roadmap stage) has three gradient
 * colours; everything else the page needs (accent, text tints, glass, buttons)
 * is derived from them here, with the text colours lightened until they meet a
 * contrast target. That way any palette, including a stage added later, keeps
 * its text readable.
 *
 * The values are written as CSS variables on <html>. The CSS reads them (see
 * src/styles/theme.css), and the background glows cross-fade between palettes.
 */
import { useEffect } from 'react'
import { GLOBE_THEMES } from '../three/palettes'

/** @typedef {[string, string, string]} Palette  Three #rrggbb colours: main, second, third. */

const SPACE = '#05030c' // the page background
const WHITE = '#ffffff'
const BLACK = '#000000'

/** Gradient colours for each page. Pages not listed (sign-in, 404) keep the default violet look. */
/** @type {Record<string, Palette>} */
export const PAGE_PALETTES = {
  '/': ['#2c4bd6', '#a8267f', '#1f9e6e'], // cover page: dark blue → red-purple, a hint of green (over black)
  '/certifications': ['#a855f7', '#e0307a', '#ff4458'], // purple → magenta → red
  '/skills': ['#ff5a1f', '#e8341c', '#ffc93c'], // orange-red, red, a hint of yellow
  '/projects': ['#ffb21e', '#ff8a14', '#ffe066'], // yellow-orange
}

/**
 * A roadmap stage's palette, made from the colours of its own planet, so a new
 * stage gets its planet's colours automatically.
 * @param {number} index
 * @returns {Palette}
 */
export function stagePalette(index) {
  const t = GLOBE_THEMES[index % GLOBE_THEMES.length]
  return [t.mid, t.hot, mix(t.mid, t.deep, 0.5)]
}

/* ------------------------------ colour maths ------------------------------ */

/** @param {string} hex */
function toRgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** @param {number[]} rgb */
function toHex(rgb) {
  return `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`
}

/** Blend `a` toward `b` by `t` (0 = a, 1 = b). @param {string} a @param {string} b @param {number} t */
export function mix(a, b, t) {
  const A = toRgb(a)
  const B = toRgb(b)
  return toHex(A.map((v, i) => v + (B[i] - v) * t))
}

/** WCAG relative luminance. @param {string} hex */
function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two colours (1 to 21). @param {string} a @param {string} b */
export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/**
 * Moves `color` toward `toward` in small steps until it reaches `ratio`
 * against `bg`, so it changes no more than it has to.
 * @param {string} color @param {string} toward @param {string} bg @param {number} ratio
 */
function reach(color, toward, bg, ratio) {
  for (let t = 0; t <= 1; t += 0.02) {
    const c = mix(color, toward, t)
    if (contrast(c, bg) >= ratio) return c
  }
  return toward
}

/**
 * Primary button colours. White text when the button can be darkened a little to
 * fit it, otherwise dark text on the bright colours (e.g. yellow-orange).
 * @param {string} c1 @param {string} c2
 */
function buttonTokens(c1, c2) {
  /** @param {string} fg @param {string} from @param {string} to */
  const worst = (fg, from, to) => Math.min(contrast(fg, from), contrast(fg, to))
  // Ends halfway to the second colour, so darkening never turns it muddy.
  const end = mix(c1, c2, 0.5)
  for (let t = 0; t <= 0.35; t += 0.05) {
    const from = mix(c1, BLACK, t)
    const to = mix(end, BLACK, 0.1 + t)
    if (worst(WHITE, from, to) >= 4.5) return { '--btn-from': from, '--btn-to': to, '--btn-fg': WHITE }
  }
  const to = mix(end, WHITE, 0.1)
  return { '--btn-from': c1, '--btn-to': to, '--btn-fg': reach(mix(c1, BLACK, 0.85), BLACK, c1, 4.5) }
}

/**
 * Every CSS variable a palette sets.
 * The UI boxes are a gradient from a deep tint of the first colour (about 26 %)
 * to one of the second (about 24 %). Text colours are checked against a panel
 * lighter than either end (30 % of the brighter colour over the page background),
 * so they keep a margin even where a bright scene shows through the glass.
 * @param {Palette} palette
 * @returns {Record<string, string>}
 */
export function paletteTokens([c1, c2, c3]) {
  const panel = [mix(c1, SPACE, 0.7), mix(c2, SPACE, 0.7)].sort((a, b) => contrast(b, SPACE) - contrast(a, SPACE))[0]
  const soft = reach(mix(c1, WHITE, 0.35), WHITE, panel, 7)
  return {
    '--pal-1': c1,
    '--pal-2': c2,
    '--pal-3': c3,
    '--pal-box-1': mix(c1, SPACE, 0.74),
    '--pal-box-2': mix(c2, SPACE, 0.76),
    '--pal-glass': mix(c1, '#0a0618', 0.84),
    '--pal-glass-deep': mix(c1, SPACE, 0.93),
    '--pal-night': mix(c1, SPACE, 0.96),
    '--color-accent': c1,
    '--color-accent-soft': soft,
    '--color-accent-glow': reach(mix(c2, WHITE, 0.2), WHITE, panel, 4.5),
    '--color-ink': mix(c1, WHITE, 0.94),
    '--color-mist': reach(mix(c1, WHITE, 0.7), WHITE, panel, 9),
    '--color-haze': reach(mix(c1, WHITE, 0.45), WHITE, panel, 5.5),
    // Gradient headings and the primary button's border (theme.css has the default look's).
    '--grad-mid': soft,
    '--grad-end': reach(mix(c2, WHITE, 0.2), WHITE, panel, 4.5),
    '--btn-border': `${soft}73`,
    ...buttonTokens(c1, c2),
  }
}

/* ------------------------------ applying it ------------------------------ */

const TOKEN_NAMES = Object.keys(paletteTokens([BLACK, BLACK, BLACK]))
/** @type {Map<string, Record<string, string>>} */
const cache = new Map()
let applied = ''
/** The glow colours on screen now (the default look's, until a palette is applied). */
let glow = ['#6d3fe0', '#4c1d95', 'transparent']

/**
 * Cross-fades the background glows: their ::after layer is painted once in the
 * outgoing colours and fades out on top of the new ones. Only its opacity
 * animates, which the browser does without repainting anything (see base.css).
 * @param {string[]} next  The incoming glow colours.
 */
function fadeGlow(next) {
  const root = document.documentElement
  glow.forEach((c, i) => root.style.setProperty(`--pal-prev-${i + 1}`, c))
  glow = next
  // Two identical animations under different names, so each change restarts it.
  root.dataset.palFade = root.dataset.palFade === 'a' ? 'b' : 'a'
}

/**
 * Switches the page to a palette, or back to the default violet look with `null`.
 * Everything changes in one step. (Spreading a switch over three frames was
 * measured too, and was no smoother.)
 * @param {Palette | null} palette
 */
export function applyPalette(palette) {
  const key = palette ? palette.join(',') : ''
  if (key === applied) return
  applied = key
  const style = document.documentElement.style
  if (!palette) {
    fadeGlow(['#6d3fe0', '#4c1d95', 'transparent'])
    for (const name of TOKEN_NAMES) style.removeProperty(name)
    return
  }
  fadeGlow([...palette])
  let tokens = cache.get(key)
  if (!tokens) {
    tokens = paletteTokens(palette)
    cache.set(key, tokens)
  }
  for (const [name, value] of Object.entries(tokens)) style.setProperty(name, value)
}

/**
 * Uses `palette` while the calling component shows (null = default look).
 * @param {Palette | null} palette
 * @param {boolean} [skip]  Leave the palette alone (another component is choosing it).
 */
export function usePagePalette(palette, skip = false) {
  const key = palette ? palette.join(',') : ''
  useEffect(() => {
    if (!skip) applyPalette(key ? /** @type {Palette} */ (key.split(',')) : null)
  }, [key, skip])
}
