// @ts-check
/*
 * Small realistic-looking planets for the "My Life Roadmap" card on the Home
 * page, painted pixel by pixel on a 2D canvas: a procedural surface (noise
 * on the sphere, so there are no seams), light from the upper left, a dark
 * night side and a thin glowing atmosphere on the rim. Each planet is drawn
 * once (and again only if the screen's pixel density changes), so they cost
 * nothing while the page is open.
 */

/** @typedef {'mercury' | 'mars' | 'earth' | 'neptune' | 'saturn'} PlanetKind */
/** @typedef {[number, number, number]} RGB */

// --- 3D value noise -----------------------------------------------------------

/** @param {number} x @param {number} y @param {number} z */
function hash(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
/** @param {number} t */
const fade = (t) => t * t * (3 - 2 * t)
/** @param {number} a @param {number} b @param {number} t */
const lerp = (a, b, t) => a + (b - a) * t

/** @param {number} x @param {number} y @param {number} z */
function noise(x, y, z) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const zi = Math.floor(z)
  const u = fade(x - xi)
  const v = fade(y - yi)
  const w = fade(z - zi)
  const c = (/** @type {number} */ dx, /** @type {number} */ dy, /** @type {number} */ dz) => hash(xi + dx, yi + dy, zi + dz)
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  )
}

/** Layered noise, about 0..1. @param {number} x @param {number} y @param {number} z @param {number} [octaves] */
function fbm(x, y, z, octaves = 4) {
  let sum = 0
  let amp = 0.5
  let norm = 0
  for (let i = 0; i < octaves; i++) {
    sum += noise(x, y, z) * amp
    norm += amp
    x *= 2.03
    y *= 2.03
    z *= 2.03
    amp *= 0.5
  }
  return sum / norm
}

// --- colour helpers -------------------------------------------------------------

/** @param {string} hex @returns {RGB} */
const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
/** @param {RGB} a @param {RGB} b @param {number} t @returns {RGB} */
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
/** @param {number} e0 @param {number} e1 @param {number} x */
const smooth = (e0, e1, x) => fade(Math.min(1, Math.max(0, (x - e0) / (e1 - e0))))

const C = {
  mercuryDark: rgb('#5f5852'), mercuryLight: rgb('#b9afa4'),
  marsDark: rgb('#7a2f17'), marsLight: rgb('#d4733a'), marsPatch: rgb('#4e2215'),
  ocean: rgb('#0b2a63'), shallow: rgb('#1f62ad'), land: rgb('#3d6a2e'), desert: rgb('#a48b58'), white: rgb('#f4f7ff'),
  neptuneDark: rgb('#2d43b4'), neptuneLight: rgb('#6f8cf2'),
  saturnDark: rgb('#b8955a'), saturnLight: rgb('#ecd9a8'), ring: rgb('#d9c59a'),
}

/**
 * Surface colour at a point on the unit sphere.
 * @param {PlanetKind} kind @param {number} x @param {number} y @param {number} z @returns {RGB}
 */
function surface(kind, x, y, z) {
  switch (kind) {
    case 'mercury': {
      const n = fbm(x * 4 + 3, y * 4, z * 4, 5)
      const pits = smooth(0.62, 0.72, fbm(x * 9, y * 9 + 7, z * 9, 2))
      return mix(mix(C.mercuryDark, C.mercuryLight, n), C.mercuryDark, pits * 0.6)
    }
    case 'mars': {
      let c = mix(C.marsDark, C.marsLight, fbm(x * 3, y * 3, z * 3 + 11, 5))
      c = mix(c, C.marsPatch, smooth(0.55, 0.68, fbm(x * 2 + 5, y * 2, z * 2, 4)) * 0.7)
      return mix(c, C.white, smooth(0.86, 0.93, Math.abs(y)) * 0.85)
    }
    case 'earth': {
      const h = fbm(x * 2.2 + 1, y * 2.2, z * 2.2, 5)
      let c = h > 0.53 ? mix(C.land, C.desert, smooth(0.45, 0.65, fbm(x * 5, y * 5, z * 5 + 3, 3))) : mix(C.ocean, C.shallow, smooth(0.35, 0.53, h))
      c = mix(c, C.white, smooth(0.86, 0.92, Math.abs(y)))
      const cloud = smooth(0.56, 0.76, fbm(x * 4 + 9, y * 6, z * 4, 5))
      return mix(c, C.white, cloud * 0.75)
    }
    case 'neptune': {
      const band = 0.5 + 0.5 * Math.sin(y * 9 + fbm(x * 3, y * 3, z * 3, 3) * 2.2)
      return mix(C.neptuneDark, C.neptuneLight, band * 0.55 + fbm(x * 2, y * 5, z * 2, 3) * 0.25)
    }
    case 'saturn':
    default: {
      const band = 0.5 + 0.5 * Math.sin(y * 16 + fbm(x * 2.5, y * 2.5, z * 2.5, 3) * 1.6)
      return mix(C.saturnDark, C.saturnLight, band * 0.7 + 0.2)
    }
  }
}

/** Atmosphere glow colour on the rim. @type {Record<PlanetKind, RGB>} */
const ATMOSPHERE = {
  mercury: rgb('#c9b9a8'),
  mars: rgb('#ff8a5c'),
  earth: rgb('#6fb7ff'),
  neptune: rgb('#9aa8ff'),
  saturn: rgb('#ffe2a8'),
}
/** How strong the rim glow is. */
const GLOW = { mercury: 0.25, mars: 0.45, earth: 0.9, neptune: 0.8, saturn: 0.5 }

// Light from the upper left and a little in front.
const L = (() => {
  const v = [-0.55, -0.62, 0.56]
  const len = Math.hypot(...v)
  return v.map((c) => c / len)
})()

/** Canvas size for a planet of the given diameter: room for the glow, and for Saturn's rings. @param {PlanetKind} kind @param {number} size */
export function canvasSize(kind, size) {
  return kind === 'saturn' ? { width: size * 2.3, height: size * 1.4 } : { width: size * 1.4, height: size * 1.4 }
}

const RING_TILT = 0.3 // how open the rings look (1 would be face-on)
const RING_ANGLE = -0.32 // the rings' slant on screen, in radians
const RING_IN = 1.28
const RING_OUT = 2.1

/**
 * Paint one planet into a canvas sized with canvasSize().
 * @param {HTMLCanvasElement} canvas @param {PlanetKind} kind @param {number} size diameter in CSS pixels
 */
export function drawPlanet(canvas, kind, size) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const { width, height } = canvasSize(kind, size)
  const W = Math.round(width * dpr)
  const H = Math.round(height * dpr)
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const img = ctx.createImageData(W, H)
  const data = img.data
  const R = (size / 2) * dpr
  const cx = W / 2
  const cy = H / 2
  const atm = ATMOSPHERE[kind]
  const glow = GLOW[kind]
  // Tilt the surface a little so the bands and continents aren't perfectly level.
  const ct = Math.cos(0.35)
  const st = Math.sin(0.35)
  const cr = Math.cos(RING_ANGLE)
  const sr = Math.sin(RING_ANGLE)

  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const nx = (px + 0.5 - cx) / R
      const ny = (py + 0.5 - cy) / R
      const d = Math.hypot(nx, ny)
      let r = 0
      let g = 0
      let b = 0
      let a = 0

      // Saturn's rings, in the ring's own tilted frame.
      let ringFront = false
      let ringA = 0
      /** @type {RGB} */
      let ringC = C.ring
      if (kind === 'saturn') {
        const u = nx * cr + ny * sr
        const v = -nx * sr + ny * cr
        const rr = Math.hypot(u, v / RING_TILT)
        if (rr > RING_IN && rr < RING_OUT) {
          const t = (rr - RING_IN) / (RING_OUT - RING_IN)
          // Banded rings with a dark gap (like the Cassini division).
          ringA = (0.55 + 0.35 * Math.sin(t * 38)) * (1 - smooth(0.6, 0.66, t) * (1 - smooth(0.66, 0.72, t)) * 0.85)
          ringA *= smooth(0, 0.06, t) * (1 - smooth(0.9, 1, t))
          ringC = mix(C.ring, C.saturnDark, t * 0.5)
          // Lit side brighter; the half below the planet's middle is in front.
          ringA *= 0.75
          ringFront = v > 0
          const lit = 0.55 + 0.45 * Math.max(0, -(u * L[0] + v * L[1]) / rr)
          ringC = mix([0, 0, 0], ringC, lit)
        }
      }

      // Thin halo just outside the rim, brighter on the lit side.
      const facing = Math.max(0, (nx * L[0] + ny * L[1]) / Math.max(d, 1e-6))
      const halo = Math.min(1, Math.exp(-Math.max(0, d - 1) * 9) * glow * (0.15 + 0.85 * facing) * 0.9)

      if (d < 1 + 0.5 / R) {
        // Planet disc, with a soft one-pixel edge.
        const cover = Math.min(1, Math.max(0, (1 - d) * R + 0.5))
        const dd = Math.min(d, 0.9999)
        const nz = Math.sqrt(1 - dd * dd)
        const sx = nx / Math.max(d, 1e-6) * dd
        const sy = ny / Math.max(d, 1e-6) * dd
        const diffuse = Math.max(0, sx * L[0] + sy * L[1] + nz * L[2])
        // Surface point, tilted.
        const x = sx * ct - sy * st
        const y = sx * st + sy * ct
        const col = surface(kind, x, y, nz)
        const shade = 0.04 + 0.96 * Math.pow(diffuse, 0.85)
        const rim = Math.pow(1 - nz, 2.6) * glow * (0.25 + diffuse)
        r = col[0] * shade + atm[0] * rim
        g = col[1] * shade + atm[1] * rim
        b = col[2] * shade + atm[2] * rim
        // Blend the soft edge into the halo instead of into nothing.
        r = lerp(atm[0], r, cover)
        g = lerp(atm[1], g, cover)
        b = lerp(atm[2], b, cover)
        a = (cover + (1 - cover) * halo) * 255
        if (ringA > 0 && ringFront) {
          r = lerp(r, ringC[0], ringA)
          g = lerp(g, ringC[1], ringA)
          b = lerp(b, ringC[2], ringA)
          a = Math.max(a, ringA * 255)
        } else if (ringA > 0 && cover < 1) {
          // Ring behind the soft edge.
          r = lerp(ringC[0], r, cover)
          g = lerp(ringC[1], g, cover)
          b = lerp(ringC[2], b, cover)
          a = Math.max(a, ringA * 255)
        }
      } else {
        if (ringA > 0) {
          r = ringC[0]
          g = ringC[1]
          b = ringC[2]
          a = ringA * 255
          r = lerp(r, atm[0], halo * 0.5)
          g = lerp(g, atm[1], halo * 0.5)
          b = lerp(b, atm[2], halo * 0.5)
        } else if (halo > 0.004) {
          r = atm[0]
          g = atm[1]
          b = atm[2]
          a = halo * 255
        }
      }

      if (a > 0) {
        const i = (py * W + px) * 4
        data[i] = Math.min(255, r)
        data[i + 1] = Math.min(255, g)
        data[i + 2] = Math.min(255, b)
        data[i + 3] = a
      }
    }
  }
  ctx.putImageData(img, 0, 0)
}
