import * as THREE from 'three'

/** Soft radial glow sprite texture. */
export function makeGlowTexture(inner = 'rgba(255,255,255,1)', mid = 'rgba(200,170,255,0.45)', size = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, inner)
  g.addColorStop(0.2, mid)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Bright star with a soft cross-shaped flare. */
export function makeFlareTexture(size = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const m = size / 2
  const g = ctx.createRadialGradient(m, m, 0, m, m, m)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.08, 'rgba(255,255,255,0.9)')
  g.addColorStop(0.25, 'rgba(200,220,255,0.25)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  ctx.globalCompositeOperation = 'lighter'
  for (const [w, h] of [
    [size, size * 0.03],
    [size * 0.03, size],
  ]) {
    const lg = ctx.createRadialGradient(m, m, 0, m, m, m)
    lg.addColorStop(0, 'rgba(255,255,255,0.8)')
    lg.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = lg
    ctx.fillRect(m - w / 2, m - h / 2, w, h)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Soft, cloudy nebula made of overlapping coloured blobs. */
export function makeNebulaTexture(colors, seed = 1, size = 512) {
  const rand = seeded(seed * 7919)
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 26; i++) {
    const x = size * (0.2 + rand() * 0.6)
    const y = size * (0.2 + rand() * 0.6)
    const r = size * (0.08 + rand() * 0.25)
    const col = new THREE.Color(colors[i % colors.length])
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgba(${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0},${0.08 + rand() * 0.12})`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Wrap-around (equirectangular) nebula + star speckle texture for the
 * "universe bubble" that surrounds each globe (and the projects sky).
 * Pass speckles = 0 for clouds only.
 */
export function makeBubbleTexture(colors, seed = 1, w = 1024, h = 512, speckles = 900) {
  const rand = seeded(seed * 104729)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'lighter'

  const blob = (x, y, r, col, a) => {
    for (const ox of [-w, 0, w]) {
      const g = ctx.createRadialGradient(x + ox, y, 0, x + ox, y, r)
      g.addColorStop(0, `rgba(${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0},${a})`)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(x + ox - r, y - r, r * 2, r * 2)
    }
  }

  // Big soft clouds, then smaller bright wisps.
  for (let i = 0; i < 18; i++) {
    blob(rand() * w, h * (0.2 + rand() * 0.6), h * (0.15 + rand() * 0.3), new THREE.Color(colors[i % colors.length]), 0.1 + rand() * 0.12)
  }
  for (let i = 0; i < 40; i++) {
    blob(rand() * w, h * (0.25 + rand() * 0.5), h * (0.02 + rand() * 0.06), new THREE.Color(colors[i % colors.length]).lerp(new THREE.Color('#ffffff'), 0.3), 0.15 + rand() * 0.25)
  }
  // Star speckle
  for (let i = 0; i < speckles; i++) {
    const a = 0.3 + rand() * 0.7
    ctx.fillStyle = `rgba(255,255,255,${a})`
    const s = rand() < 0.95 ? 1 : 2
    ctx.fillRect(rand() * w, rand() * h, s, s)
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  return tex
}

function seeded(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/**
 * Wide, soft glow with a long fall-off (white centre -> gold -> orange), used
 * to fake a bloom pass around a very bright light.
 * @param {[number, string][]} stops  Gradient stops from the centre outwards.
 */
export function makeBloomTexture(
  stops = [
    [0, 'rgba(255,255,250,1)'],
    [0.07, 'rgba(255,246,214,0.95)'],
    [0.2, 'rgba(255,196,92,0.55)'],
    [0.45, 'rgba(255,132,30,0.16)'],
    [1, 'rgba(0,0,0,0)'],
  ],
  size = 256,
) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const m = size / 2
  const g = ctx.createRadialGradient(m, m, 0, m, m, m)
  for (const [at, color] of stops) g.addColorStop(at, color)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Lens-flare spikes: long thin streaks through the centre at the given angles
 * (degrees) and relative lengths, like a camera's starburst on a hot light.
 * @param {[number, number, number][]} spikes  [angle, length 0..1, width px]
 */
export function makeSpikeTexture(
  spikes = [
    [0, 1, 3],
    [90, 0.75, 3],
    [45, 0.42, 2],
    [-45, 0.5, 2],
  ],
  size = 512,
) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const m = size / 2
  ctx.globalCompositeOperation = 'lighter'
  for (const [angle, len, width] of spikes) {
    const half = m * len
    ctx.save()
    ctx.translate(m, m)
    ctx.rotate((angle * Math.PI) / 180)
    const g = ctx.createLinearGradient(-half, 0, half, 0)
    g.addColorStop(0, 'rgba(255,200,120,0)')
    g.addColorStop(0.42, 'rgba(255,236,200,0.55)')
    g.addColorStop(0.5, 'rgba(255,255,255,1)')
    g.addColorStop(0.58, 'rgba(255,236,200,0.55)')
    g.addColorStop(1, 'rgba(255,200,120,0)')
    ctx.fillStyle = g
    for (let k = 0; k < 3; k++) {
      // Three passes, wide and faint to thin and bright, give the streak a soft edge.
      const w = width * (3 - k)
      ctx.globalAlpha = 0.25 + k * 0.3
      ctx.fillRect(-half, -w / 2, half * 2, w)
    }
    ctx.restore()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
