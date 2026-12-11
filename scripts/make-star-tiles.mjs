// Generates the star tiles used inside the UI boxes (src/assets/stars-*.svg).
// Run with: node scripts/make-star-tiles.mjs
// The stars are vector shapes, so they stay sharp at any screen density or zoom.
// A fixed seed keeps the output the same on every run.
import { writeFileSync } from 'node:fs'

function rng(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const pick = (r, list) => {
  let x = r() * list.reduce((s, [, w]) => s + w, 0)
  for (const [v, w] of list) if ((x -= w) < 0) return v
  return list[0][0]
}
const f = (n) => +n.toFixed(2)

// Star tints from the reference photos: white, blue-white, peach, pink.
const TINTS = [['#ffffff', 5], ['#dbe6ff', 2], ['#ffe4c8', 1.5], ['#ffd3ea', 1.5]]

/** Copies anything near an edge to the opposite side, so the tile repeats seamlessly. */
function wrapped(size, x, y, margin, draw) {
  let out = ''
  for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
    const X = x + dx
    const Y = y + dy
    if (X > -margin && X < size + margin && Y > -margin && Y < size + margin) out += draw(X, Y)
  }
  return out
}

function svg(size, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>\n`
}

// 1. Star dust: many tiny pin-point stars of mixed brightness.
{
  const r = rng(7)
  const size = 240
  let body = ''
  for (let i = 0; i < 115; i++) {
    // Centres on half pixels, so a 1-px star lands on one pixel instead of smearing over four.
    const x = Math.floor(r() * size) + 0.5
    const y = Math.floor(r() * size) + 0.5
    const rad = pick(r, [[0.55, 7], [0.8, 2.5], [1.05, 0.5]])
    const op = f(rad > 0.6 ? 0.6 + r() * 0.4 : 0.3 + r() * 0.45)
    const fill = pick(r, TINTS)
    body += wrapped(size, x, y, 2, (X, Y) => `<circle cx="${X}" cy="${Y}" r="${rad}" fill="${fill}" fill-opacity="${op}"/>`)
  }
  writeFileSync(new URL('../src/assets/stars-dust.svg', import.meta.url), svg(size, body))
}

// 2. Brighter stars, a few of them with sharp four-point diffraction spikes.
{
  const r = rng(42)
  const size = 380
  let body = ''
  for (let i = 0; i < 14; i++) {
    const x = Math.floor(r() * size) + 0.5
    const y = Math.floor(r() * size) + 0.5
    const fill = pick(r, TINTS)
    const rad = f(0.95 + r() * 0.4)
    body += wrapped(size, x, y, 3, (X, Y) => `<circle cx="${X}" cy="${Y}" r="${rad}" fill="${fill}"/>`)
  }
  for (let i = 0; i < 4; i++) {
    const x = Math.floor(r() * size) + 0.5
    const y = Math.floor(r() * size) + 0.5
    const fill = pick(r, [['#ffffff', 2], ['#dbe6ff', 1], ['#ffe4c8', 1]])
    const L = 7 + r() * 5 // long spikes
    const l = L * 0.42 // short diagonal spikes
    const w = 0.5 // spike half-width at the core: thin, so the spikes stay crisp
    const star = (X, Y, len, rot) => {
      const pts = []
      for (let k = 0; k < 8; k++) {
        const a = rot + (k * Math.PI) / 4
        const d = k % 2 === 0 ? len : w
        pts.push(`${f(X + Math.sin(a) * d)},${f(Y - Math.cos(a) * d)}`)
      }
      return `<polygon points="${pts.join(' ')}"/>`
    }
    body += wrapped(size, x, y, L + 1, (X, Y) =>
      `<g fill="${fill}"><circle cx="${X}" cy="${Y}" r="3" fill-opacity="0.18"/>` +
      `${star(X, Y, L, 0)}<g fill-opacity="0.55">${star(X, Y, l, Math.PI / 4)}</g>` +
      `<circle cx="${X}" cy="${Y}" r="1.35"/></g>`)
  }
  writeFileSync(new URL('../src/assets/stars-bright.svg', import.meta.url), svg(size, body))
}
