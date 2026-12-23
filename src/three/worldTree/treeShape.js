// @ts-check
/*
 * The shape of the cover page's world tree (Yggdrasil): every stick of its trunk,
 * branches and roots, worked out once. Pure maths, no three.js, and seeded, so the
 * tree looks the same on every visit.
 *
 *   branches   a wide crown; one branch tip per certificate carries a small star
 *   roots      one main root per skill, each ending in a light
 *
 * Units: the trunk meets its roots at y = 0 and the crown tops out near y = 2.2.
 */

/** @typedef {[number, number, number]} Vec3 */
/**
 * @typedef {object} TreeShape
 * @property {number} count        How many sticks.
 * @property {Float32Array} starts  x, y, z of each stick's lower end.
 * @property {Float32Array} ends    x, y, z of its upper end.
 * @property {Float32Array} radii   Its thickness at each end.
 * @property {Float32Array} births  When each end grows, from 0 (trunk) to 1 (tips).
 * @property {Vec3[]} stars         Where the certificates' stars sit.
 * @property {Vec3[]} rootTips      Where the skills' lights sit.
 */

/**
 * The wormhole, far behind the tree. Its disc is wider than the crown, so the swirl
 * shows all round it; set a little low, because things further back look higher up.
 */
export const WORMHOLE = { x: 0, y: 0.95, z: -2.3, r: 2.04 }

/** The crown's outline as seen from the front: it hides the middle of the wormhole. */
export const CROWN = { x: 0, y: 1.32, rx: 1.22, ry: 0.98 }

/** Roots drawn even when there are fewer skills, so the tree always stands on something. */
const MIN_ROOTS = 9
const MAX_ROOTS = 36

/** A small seeded random generator (mulberry32). @param {number} seed */
function seeded(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** @param {Vec3} a @param {Vec3} b @param {number} [k] @returns {Vec3} */
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
/** @param {Vec3} a @param {Vec3} b */
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
/** @param {Vec3} v @returns {Vec3} */
const unit = (v) => {
  const l = Math.hypot(...v) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}
/** @param {Vec3} a @param {Vec3} b @returns {Vec3} */
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** `dir` bent by `angle`, toward the side given by `turn` (both radians). @param {Vec3} dir @param {number} angle @param {number} turn @returns {Vec3} */
function bend(dir, angle, turn) {
  const u = unit(cross(dir, Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]))
  const v = cross(dir, u)
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const part = (/** @type {number} */ i) => dir[i] * c + (u[i] * Math.cos(turn) + v[i] * Math.sin(turn)) * s
  return unit([part(0), part(1), part(2)])
}

/**
 * @param {{ certs: number, skills: number, detail: number }} input
 *        `detail` is how many times a branch forks (8 on a computer, 7 on a phone).
 * @returns {TreeShape}
 */
export function growTree({ certs, skills, detail }) {
  let rand = seeded(20261)
  const between = (/** @type {number} */ a, /** @type {number} */ b) => a + rand() * (b - a)
  /** @type {{ a: Vec3, b: Vec3, r0: number, r1: number, d0: number, d1: number, root: boolean }[]} */
  const sticks = []
  /** @type {{ p: Vec3, d: number }[]} */
  const tips = []
  const stick = (/** @type {Vec3} */ a, /** @type {Vec3} */ b, /** @type {number} */ r0, /** @type {number} */ r1, /** @type {number} */ d0, root = false) => {
    const d1 = d0 + distance(a, b)
    sticks.push({ a, b, r0, r1, d0, d1, root })
    return d1
  }

  // ---- trunk: thick, with a slight lean, flaring where it meets the roots
  /** @type {[number, number, number, number][]} x, y, z, radius */
  const trunk = [
    [0, -0.06, 0, 0.3],
    [0.01, 0.1, 0, 0.215],
    [-0.015, 0.32, 0.01, 0.175],
    [0, 0.54, 0.02, 0.16],
    [0.03, 0.74, 0.02, 0.155],
    [0.02, 0.92, 0, 0.135],
  ]
  let d = 0
  /** Distance grown at each point of the trunk. */
  const trunkAt = [0]
  for (let i = 1; i < trunk.length; i++) {
    const [ax, ay, az, ar] = trunk[i - 1]
    const [bx, by, bz, br] = trunk[i]
    d = stick([ax, ay, az], [bx, by, bz], ar, br, d)
    trunkAt.push(d)
  }

  // ---- crown: each branch forks into two or three shorter, thinner ones
  /** Keeps the right side to the crown's round outline. */
  const pastEdge = (/** @type {Vec3} */ p) => p[0] > 0.7 && Math.hypot(p[0] / 1.24, (p[1] - 1.22) / 1.22) > 1
  /** @param {Vec3} from @param {Vec3} dir @param {number} length @param {number} radius @param {number} forks @param {number} grown */
  const branch = (from, dir, length, radius, forks, grown) => {
    const to = add(from, dir, length)
    if (pastEdge(to)) return
    const end = stick(from, to, radius, radius * 0.78, grown)
    if (forks <= 1) {
      tips.push({ p: to, d: end })
      return
    }
    const children = rand() < 0.5 ? 2 : 3
    const turn = rand() * Math.PI * 2
    for (let i = 0; i < children; i++) {
      const next = bend(dir, between(0.26, 0.72), turn + (i / children) * Math.PI * 2 + between(-0.5, 0.5))
      // The outer twigs droop under their own weight, more so low on the tree.
      const droop = forks < 5 ? 0.1 + 0.16 * Math.max(0, 1.2 - to[1]) : -0.06
      branch(to, unit([next[0], next[1] - droop, next[2]]), length * between(0.72, 0.9), Math.max(0.0075, radius * 0.7), forks - 1, end)
    }
  }
  // The great limbs: [compass bearing, how steeply it climbs, length], bearing 0 = right, 90° = toward you.
  const limbs = [
    [8, 58, 0.4], [60, 34, 0.36], [112, 50, 0.4], [168, 30, 0.44], [205, 56, 0.42], [255, 38, 0.38], [318, 44, 0.38], [90, 82, 0.46], [185, 12, 0.36],
  ]
  const growLimb = (/** @type {number[]} */ [bearing, climb, length], /** @type {number} */ k) => {
    const b = (bearing * Math.PI) / 180
    const c = (climb * Math.PI) / 180
    const [x, y, z, r] = trunk[k]
    branch([x, y, z], [Math.cos(b) * Math.cos(c), Math.sin(c), Math.sin(b) * Math.cos(c)], length * 0.74, r * 0.6, detail, trunkAt[k])
  }
  limbs.forEach((limb, i) => growLimb(limb, i % 3 === 2 ? 4 : 5))
  // More on the right. They draw their own random numbers, so the rest keeps its shape.
  const shared = rand
  rand = seeded(417)
  const rightLimbs = [
    [28, 52, 0.46], [345, 44, 0.46], [10, 66, 0.48], [40, 28, 0.42], [355, 24, 0.44], [62, 58, 0.44],
  ]
  rightLimbs.forEach((limb) => growLimb(limb, 5))
  rand = shared
  const crownEnd = tips.reduce((m, t) => Math.max(m, t.d), d + 0.1)

  // ---- one star per certificate, on branch tips well inside the crown, facing the visitor
  const inside = tips.filter(({ p }) => p[2] > 0.15 && Math.hypot((p[0] + 0.05) / 0.72, (p[1] - 1.5) / 0.5) < 1)
  /** @type {Vec3[]} */
  const stars = []
  while (stars.length < Math.min(certs, inside.length)) {
    // Each goes to the tip furthest from the stars so far, which spreads them evenly.
    let best = inside[0].p
    let bestGap = -1
    for (const { p } of inside) {
      const gap = stars.length
        ? Math.min(...stars.map((s) => Math.hypot(s[0] - p[0], s[1] - p[1])))
        : 1 / (0.01 + Math.hypot(p[0] + 0.1, p[1] - 1.5))
      if (gap > bestGap) {
        best = p
        bestGap = gap
      }
    }
    stars.push(best)
  }

  // ---- roots: one per skill, fanned out below, long and short by turns
  const rootCount = Math.min(MAX_ROOTS, Math.max(MIN_ROOTS, skills))
  /** @type {Vec3[]} */
  const rootTips = []
  let rootEnd = 0.1
  for (let i = 0; i < rootCount; i++) {
    const side = rootCount === 1 ? 0 : (i / (rootCount - 1)) * 2 - 1 // -1 left … 1 right
    const tier = [0, 1, 0.5][i % 3]
    const reach = side * (1.08 + 0.32 * tier) + between(-0.03, 0.03)
    const drop = (0.5 + 0.34 * tier) * (1 - 0.42 * side * side) + between(-0.03, 0.03)
    const front = 0.18 + 0.5 * (1 - Math.abs(side)) * (i % 2 ? 1 : 0.45)
    const phase = rand() * 6.3
    const fall = between(0.85, 1.7) // some dive straight away, some run out first
    const knot = between(0.035, 0.075)
    const steps = 11
    let from = /** @type {Vec3} */ ([side * 0.16, 0.04, 0.1])
    let g = 0
    for (let k = 1; k <= steps; k++) {
      const f = k / steps
      const wave = Math.sin(f * 8 + phase) * knot * Math.sqrt(f) * (k < steps ? 1 : 0.6)
      /** @type {Vec3} */
      const to = [side * 0.16 + (reach - side * 0.16) * f ** 0.85 + wave, 0.04 - drop * f ** fall - wave * 0.7, 0.1 + front * f]
      const thick = 0.06 * (1 - f) ** 1.1 + 0.01
      g = stick(from, to, 0.06 * (1 - (k - 1) / steps) ** 1.1 + 0.01, thick, g, true)
      if (k > 1 && k < steps) {
        // Fine rootlets.
        for (let n = 0; n < (detail > 7 ? 3 : 2); n++) {
          let p = to
          let dir = bend(unit([reach, -drop * 1.1, front * 0.4]), between(0.4, 1), rand() * 6.3)
          let gg = g
          let t = thick * 0.5
          for (let m = 0; m < 3; m++) {
            const q = add(p, dir, between(0.05, 0.09))
            gg = stick(p, q, Math.max(0.005, t), Math.max(0.004, t * 0.7), gg, true)
            p = q
            t *= 0.7
            dir = bend(dir, between(0.2, 0.6), rand() * 6.3)
          }
        }
      }
      from = to
    }
    rootEnd = Math.max(rootEnd, g)
    if (i < skills) rootTips.push(from)
  }

  const n = sticks.length
  const starts = new Float32Array(n * 3)
  const ends = new Float32Array(n * 3)
  const radii = new Float32Array(n * 2)
  const births = new Float32Array(n * 2)
  sticks.forEach((s, i) => {
    starts.set(s.a, i * 3)
    ends.set(s.b, i * 3)
    radii.set([s.r0, s.r1], i * 2)
    const full = s.root ? rootEnd : crownEnd
    births.set([Math.min(0.995, s.d0 / full), Math.min(1, s.d1 / full)], i * 2)
  })
  return { count: n, starts, ends, radii, births, stars, rootTips }
}
