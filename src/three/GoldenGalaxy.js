import * as THREE from 'three'
import { OrbitNodeScene } from './OrbitNodeScene'
import { StarCloud, StarSphere } from './realisticStars'
import { MEGA_REACH, MegaRings } from './megaRings'
import { SpaceLens } from './spaceLens'
import { gauss } from './random'
import { makeBloomTexture, makeSpikeTexture } from './textures'
import { createNodeLabel } from './labels'
import { skillCategories } from '../data/skillColors'
import {
  coreVertex,
  coreFragment,
  shellVertex,
  shellFragment,
  streamVertex,
  streamFragment,
  swirlVertex,
  swirlFragment,
  rayVertex,
  rayFragment,
  ringVertex,
  ringFragment,
  jetVertex,
  jetFragment,
} from './shaders/golden'

/*
 * Skills page scene, recreated from the reference videos: a blazing golden
 * globe with no hard edge, hundreds of gold lines pouring out of it (some
 * flowing back in) with streaks of light running along them, comet trails
 * swirling round it, rays bursting out of it, one bright jet, and broken rings
 * of fire orbiting further out, all on a dark starry sky.
 * The glow "breathes" like the video's pulsing bloom.
 *
 * At the centre is a golden, white-hot globe; the resume is a node floating
 * inside it (click it, or its label, to open the PDF). Each skill is a
 * glowing node floating on its own tilted orbit around the globe. Around all of
 * it turns a giant machine of nested metal hoops (megaRings.js), which bends the
 * space around it like a black hole does (spaceLens.js).
 *
 * Turning or panning the camera builds up "energy": the fire rings ring like
 * struck bells (a wave runs round them, they swell, gain an echo ring and burn
 * brighter) and the globe swells and flares, then everything wobbles back to
 * rest, as in the reference videos. Zooming only brightens the glow: nothing
 * tilts, swells or wobbles, so scrolling simply moves you closer or further.
 */

const CORE_R = 0.55 // white-hot centre
const INNER_R = 0.92 // inner golden layer of the globe
const SHELL_R = 1.3 // outer, boiling golden shell
const GLOBE_R = 1.45 // what counts as "behind the globe" for labels
const FOV = 55 // the camera's vertical field of view (set in OrbitNodeScene)
const RESUME_ID = '__resume'
const STREAM_OUT = 7 // how far the outflowing lines reach
const RAY_REACH = 8

const RINGS = [
  // Spread well apart, outside the flowing lines (which reach STREAM_OUT) and inside
  // the machine's innermost hoop (see megaRings.js).
  { radius: 9, tilt: 0.3, node: 0.5, spin: 0.06, seed: 1.7 },
  { radius: 10.9, tilt: -0.2, node: 1.9, spin: -0.045, seed: 8.3 },
  { radius: 12.8, tilt: 0.14, node: 3.1, spin: 0.03, seed: 15.1 },
]

/** Line colours: golden, orange, yellow and bright yellow. */
const SPARK_PALETTE = [
  [new THREE.Color('#ffc14a'), 0.32], // golden
  [new THREE.Color('#ff9a2e'), 0.22], // orange
  [new THREE.Color('#ffd84a'), 0.24], // yellow
  [new THREE.Color('#fff08a'), 0.16], // bright yellow
  [new THREE.Color('#fff6d6'), 0.06], // white-hot
]
function sparkColor() {
  let r = Math.random()
  for (const [c, p] of SPARK_PALETTE) {
    if ((r -= p) <= 0) return c
  }
  return SPARK_PALETTE[0][0]
}

/** The resume node: white-hot dot, bright ring, then a dark ring so it reads against the bright globe. */
function makeResumeNodeTexture(size = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const m = size / 2
  const g = ctx.createRadialGradient(m, m, 0, m, m, m)
  g.addColorStop(0, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,240,200,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const ring = (r, width, color) => {
    ctx.beginPath()
    ctx.arc(m, m, r * size, 0, Math.PI * 2)
    ctx.lineWidth = width * size
    ctx.strokeStyle = color
    ctx.stroke()
  }
  ring(0.33, 0.07, 'rgba(70,28,0,0.85)')
  ring(0.27, 0.04, 'rgba(255,255,255,1)')
  ring(0.21, 0.04, 'rgba(70,28,0,0.7)')
  const dot = ctx.createRadialGradient(m, m, 0, m, m, size * 0.17)
  dot.addColorStop(0, '#ffffff')
  dot.addColorStop(0.6, '#fff6d8')
  dot.addColorStop(1, '#ffc24a')
  ctx.fillStyle = dot
  ctx.beginPath()
  ctx.arc(m, m, size * 0.17, 0, Math.PI * 2)
  ctx.fill()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Thin bright ring for the resume node's "sonar" ping. */
function makeSonarTexture(size = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, size * 0.44, 0, Math.PI * 2)
  ctx.lineWidth = size * 0.035
  ctx.strokeStyle = 'rgba(255,244,214,1)'
  ctx.stroke()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Stable 0..1 numbers from a skill's id, so it keeps its orbit when the list changes. */
function seededRandom(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
}

/** Camera distance that keeps the skills' orbits in view on any screen shape. */
/**
 * Where the camera starts: far enough back that the giant machine fits the screen's
 * width, and always outside it. On phones the distance is capped so the supernova
 * doesn't shrink to a dot (the skills still orbit into view, and pinching zooms out).
 * @param {HTMLElement} container
 * @param {number} rise  Camera height as a share of its forward distance.
 * @returns {number} The camera's forward distance (its height is `rise` times this).
 */
function homeDistance(container, rise) {
  const aspect = (container.clientWidth || 1) / (container.clientHeight || 1)
  const fit = MEGA_REACH / (Math.tan(THREE.MathUtils.degToRad(FOV) / 2) * aspect)
  return THREE.MathUtils.clamp(fit, MEGA_REACH * 1.5, 34) / Math.sqrt(1 + rise * rise)
}

export class GoldenGalaxy extends OrbitNodeScene {
  /**
   * @param {HTMLElement} container
   * @param {HTMLElement} labelLayer
   * @param {object} o
   * @param {(id: string) => void} o.onSelect
   * @param {boolean} [o.reducedMotion]
   * @param {() => void} [o.onResume]  The resume node (or its label) was clicked.
   * @param {() => { resume: Parameters<GoldenGalaxy['setResume']>[0], filter: string | null }} [o.getState]
   *        The page's current resume and filter state, read once when the scene is created
   *        (later changes are pushed with setResume / setFilter).
   */
  constructor(container, labelLayer, { onSelect, reducedMotion = false, onResume, getState } = {}) {
    // Tall screens (phones) look down on the galaxy more steeply, so it fills their height.
    const portrait = container.clientHeight > container.clientWidth
    const rise = portrait ? 0.72 : 0.5
    const dist = homeDistance(container, rise)
    const home = new THREE.Vector3(0, dist * rise, dist)
    super(container, labelLayer, {
      onSelect,
      reducedMotion,
      // Off for the same reason as the projects vortex: MSAA on thousands of
      // additive lines is very slow on integrated GPUs and adds nothing here.
      antialias: false,
      clearColor: '#040201',
      homeCamera: home,
      introCamera: new THREE.Vector3(0.9, 0.7, 3.2),
      introDuration: 3,
      maxDistance: 58, // far enough out to take in the whole machine
      minPolarAngle: 0.1,
      maxPolarAngle: Math.PI - 0.1,
      reducedMotionSpeed: 0.4,
      glowColors: ['rgba(255,255,255,1)', 'rgba(255,214,150,0.5)'],
      node: {
        scale: 0.62,
        twinkleSpeed: 2,
        twinkleInReducedMotion: true,
        hoverScale: 1.5,
        depthTest: false,
        className: 'scene-label galaxy-label skill-label',
      },
      label: { fadeRange: 26, minOpacity: 0.6 },
    })
    this.onResume = onResume
    this.filter = null
    this.orbitTime = 0
    this.orbitRate = 1
    this.labelHover = null
    this.frame = 0
    /** Camera-motion energy (0..1) and the spring that makes the rings and globe wobble back. */
    this.motion = 0 // any camera movement: drives the glow
    this.turning = 0 // turning and panning only: drives everything that changes shape
    this.springX = 0
    this.springV = 0
    this.lastCam = new THREE.Vector3()
    this.lastDist = -1

    this.galaxy = new THREE.Group()
    // Tip the whole galaxy a little, so the disk reads as a tilted plate like in the video.
    this.galaxy.rotation.set(0.1, 0, -0.07)
    this.scene.add(this.galaxy)
    this.coreGroup = new THREE.Group()
    this.galaxy.add(this.coreGroup)

    this.buildGlobe()
    this.buildJet()
    this.buildStreams(this.mobile ? 360 : 720, 28)
    this.buildSwirls(this.mobile ? 120 : 240, 72)
    this.buildRays(this.mobile ? 320 : 650)
    this.buildRings()
    this.machine = new MegaRings({ mobile: this.mobile, reducedMotion })
    this.scene.add(this.machine.group)
    this.buildGlow()
    this.buildResumeNode()
    if (getState) {
      const state = getState()
      this.setResume(state.resume)
      this.filter = state.filter
    }

    // The same realistic stars as the UI boxes: a distant sky, plus some floating
    // around the galaxy for depth as you orbit and zoom.
    this.stars = new StarSphere({ pixelRatio: this.pixelRatio, reducedMotion })
    this.stars.fit(container.clientWidth, container.clientHeight, this.camera.fov)
    this.nearStars = new StarCloud({ pixelRatio: this.pixelRatio, count: 500, inner: 12, outer: 57, reducedMotion })
    this.scene.add(this.stars.points, this.nearStars.points)
    this.scene.add(this.nodeGroup)

    // Without it (very old devices) the scene is simply drawn unbent.
    if (SpaceLens.supported(this.renderer)) {
      this.lens = new SpaceLens({
        renderer: this.renderer,
        scene: this.scene,
        machine: this.machine,
        sky: [this.stars.points, this.nearStars.points],
        galaxy: [this.galaxy],
      })
    }

    this.start()
  }

  // ---------------------------------------------------------------- build
  /** The golden globe: white-hot centre, an inner gold layer and a boiling, faceted outer shell. */
  buildGlobe() {
    this.globe = new THREE.Group()
    this.coreGroup.add(this.globe)
    this.coreMat = new THREE.ShaderMaterial({
      vertexShader: coreVertex,
      fragmentShader: coreFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.coreGeo = new THREE.SphereGeometry(CORE_R, 48, 32)
    this.globe.add(new THREE.Mesh(this.coreGeo, this.coreMat))

    const layer = (radius, detail, { base, boil, deep, gold, speed }) => {
      const geo = new THREE.IcosahedronGeometry(radius, detail)
      const mat = new THREE.ShaderMaterial({
        vertexShader: shellVertex,
        fragmentShader: shellFragment,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 1 },
          uBase: { value: base },
          uBoil: { value: boil },
          uDeep: { value: new THREE.Color(deep) },
          uGold: { value: new THREE.Color(gold) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.userData.speed = speed
      this.globe.add(mesh)
      return mesh
    }
    // Finely divided and smooth-shaded, so the surface and outline have no facets or jagged edges.
    this.globeLayers = [
      layer(INNER_R, 16, { base: 0.55, boil: 0.8, deep: '#ffc23a', gold: '#fff4c4', speed: 0.6 }),
      layer(SHELL_R, 16, { base: 0.38, boil: 1.2, deep: '#ff9a18', gold: '#ffe066', speed: 1 }),
    ]
  }

  buildJet() {
    const dir = new THREE.Vector3(-0.42, 1, 0.22).normalize()
    const orient = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
    const make = (top, bottom, length, color, opacity) => {
      const geo = new THREE.CylinderGeometry(top, bottom, 1, 16, 1, true)
      geo.translate(0, 0.5, 0) // base at the core, tip at y = 1
      const mat = new THREE.ShaderMaterial({
        vertexShader: jetVertex,
        fragmentShader: jetFragment,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: opacity }, uColor: { value: new THREE.Color(color) } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.scale.set(1, length, 1)
      mesh.quaternion.copy(orient)
      this.coreGroup.add(mesh)
      return mesh
    }
    this.jets = [make(0.012, 0.075, 6.4, '#ffe8a8', 1), make(0.07, 0.34, 5.2, '#ffa53a', 0.3)]
  }

  /**
   * Lines pouring out of the globe: each leaves the surface at its own latitude,
   * curls round and flattens into the disk. About a fifth flow back in.
   */
  buildStreams(count, segs) {
    const verts = count * segs * 2
    const attrs = { aS: 1, aA0: 1, aE0: 1, aR1: 1, aTwist: 1, aPhase: 1, aSpeed: 1, aColor: 3 }
    const data = Object.fromEntries(Object.entries(attrs).map(([k, n]) => [k, new Float32Array(verts * n)]))
    let v = 0
    for (let i = 0; i < count; i++) {
      const line = {
        aA0: Math.random() * Math.PI * 2,
        aE0: (Math.random() - 0.5) * Math.PI * 0.9 * (Math.random() < 0.6 ? 0.6 : 1),
        aR1: 2.6 + (STREAM_OUT - 2.6) * Math.random() ** 0.8,
        aTwist: (0.8 + Math.random() * 2.4) * (Math.random() < 0.85 ? 1 : -1),
        aPhase: Math.random(),
        aSpeed: (0.25 + Math.random() * 0.45) * (Math.random() < 0.8 ? 1 : -1),
      }
      const col = sparkColor()
      const b = 0.6 + Math.random() * 0.4
      for (let k = 0; k < segs; k++) {
        for (const sv of [k / segs, (k + 1) / segs]) {
          data.aS[v] = sv
          for (const key of ['aA0', 'aE0', 'aR1', 'aTwist', 'aPhase', 'aSpeed']) data[key][v] = line[key]
          data.aColor.set([col.r * b, col.g * b, col.b * b], v * 3)
          v++
        }
      }
    }
    this.streamGeo = new THREE.BufferGeometry()
    this.streamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3))
    for (const [k, n] of Object.entries(attrs)) this.streamGeo.setAttribute(k, new THREE.BufferAttribute(data[k], n))
    this.streamMat = new THREE.ShaderMaterial({
      vertexShader: streamVertex,
      fragmentShader: streamFragment,
      uniforms: { uTime: { value: 0 }, uR0: { value: SHELL_R * 0.92 }, uMotion: { value: 0 }, uOpacity: { value: 0.85 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.streams = new THREE.LineSegments(this.streamGeo, this.streamMat)
    this.streams.frustumCulled = false
    this.galaxy.add(this.streams)
  }

  /** Comet trails swirling round the globe on tilted circles that breathe in and out. */
  buildSwirls(count, segs) {
    const verts = count * segs * 2
    const attrs = { aU: 1, aR: 1, aTilt: 1, aYaw: 1, aPhase: 1, aSpeed: 1, aArc: 1, aColor: 3 }
    const data = Object.fromEntries(Object.entries(attrs).map(([k, n]) => [k, new Float32Array(verts * n)]))
    let v = 0
    for (let i = 0; i < count; i++) {
      const circle = {
        aR: SHELL_R * 1.15 + Math.random() ** 1.4 * 3.6,
        aTilt: gauss() * 0.35,
        aYaw: Math.random() * Math.PI * 2,
        aPhase: Math.random(),
        aSpeed: (0.12 + Math.random() * 0.25) * (Math.random() < 0.85 ? 1 : -1),
        aArc: 0.12 + Math.random() * 0.3,
      }
      const col = sparkColor()
      const b = 0.65 + Math.random() * 0.35
      for (let k = 0; k < segs; k++) {
        for (const u of [k / segs, (k + 1) / segs]) {
          data.aU[v] = u
          for (const key of ['aR', 'aTilt', 'aYaw', 'aPhase', 'aSpeed', 'aArc']) data[key][v] = circle[key]
          data.aColor.set([col.r * b, col.g * b, col.b * b], v * 3)
          v++
        }
      }
    }
    this.swirlGeo = new THREE.BufferGeometry()
    this.swirlGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3))
    for (const [k, n] of Object.entries(attrs)) this.swirlGeo.setAttribute(k, new THREE.BufferAttribute(data[k], n))
    this.swirlMat = new THREE.ShaderMaterial({
      vertexShader: swirlVertex,
      fragmentShader: swirlFragment,
      uniforms: { uTime: { value: 0 }, uMotion: { value: 0 }, uOpacity: { value: 0.9 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.swirls = new THREE.LineSegments(this.swirlGeo, this.swirlMat)
    this.swirls.frustumCulled = false
    this.galaxy.add(this.swirls)
  }

  /** Rays bursting out of the globe in every direction. */
  buildRays(count) {
    const aDir = new Float32Array(count * 2 * 3)
    const aEnd = new Float32Array(count * 2)
    const aSeed = new Float32Array(count * 2)
    const aColor = new Float32Array(count * 2 * 3)
    const d = new THREE.Vector3()
    for (let i = 0; i < count; i++) {
      d.randomDirection()
      const seed = Math.random()
      const col = sparkColor()
      for (let e = 0; e < 2; e++) {
        const v = i * 2 + e
        aDir.set([d.x, d.y, d.z], v * 3)
        aEnd[v] = e
        aSeed[v] = seed
        aColor.set([col.r, col.g, col.b], v * 3)
      }
    }
    this.rayGeo = new THREE.BufferGeometry()
    this.rayGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 2 * 3), 3))
    this.rayGeo.setAttribute('aDir', new THREE.BufferAttribute(aDir, 3))
    this.rayGeo.setAttribute('aEnd', new THREE.BufferAttribute(aEnd, 1))
    this.rayGeo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1))
    this.rayGeo.setAttribute('aColor', new THREE.BufferAttribute(aColor, 3))
    this.rayMat = new THREE.ShaderMaterial({
      vertexShader: rayVertex,
      fragmentShader: rayFragment,
      uniforms: { uTime: { value: 0 }, uReach: { value: RAY_REACH }, uOpacity: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.rays = new THREE.LineSegments(this.rayGeo, this.rayMat)
    this.rays.frustumCulled = false
    this.galaxy.add(this.rays)
  }

  /** Broken rings of fire: a bright thin core plus a wide, faint glow around it. */
  buildRings() {
    this.rings = []
    this.ringGeos = []
    this.ringMats = []
    /** @type {{ radius: number, speed: number, quaternion: THREE.Quaternion }[]} */
    this.ringFrames = []
    for (const ring of RINGS) {
      const holder = new THREE.Group()
      holder.rotation.y = ring.node
      this.galaxy.add(holder)
      const spin = new THREE.Group()
      // A torus lies in the XY plane; turn it flat into the disk, then tilt it.
      spin.rotation.x = Math.PI / 2 + ring.tilt
      holder.add(spin)
      const echoes = []
      // Bright thin core, wide faint glow, and an "echo" copy that only shows while
      // the camera moves (the doubled rings in the video).
      for (const [tube, opacity, soft, color, hot, segs, echo] of [
        [0.11, 1, 0.02, '#ff7a12', '#fff3c4', 420, false],
        [0.48, 0.34, 0.12, '#ff5a00', '#ffb347', 220, false],
        [0.09, 0, 0.04, '#ff8a20', '#ffe6a0', 320, true],
      ]) {
        const geo = new THREE.TorusGeometry(ring.radius, tube, 8, segs)
        const mat = new THREE.ShaderMaterial({
          vertexShader: ringVertex,
          fragmentShader: ringFragment,
          uniforms: {
            uTime: { value: 0 },
            uSeed: { value: ring.seed },
            uOpacity: { value: opacity },
            uSoft: { value: soft },
            uMotion: { value: 0 },
            uHeat: { value: 0 },
            uColor: { value: new THREE.Color(color) },
            uHot: { value: new THREE.Color(hot) },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
        const mesh = new THREE.Mesh(geo, mat)
        spin.add(mesh)
        if (echo) echoes.push(mesh)
        this.ringGeos.push(geo)
        this.ringMats.push(mat)
      }
      this.rings.push({ spin, speed: ring.spin, echoes })
      // The ring's plane in world space (galaxy tilt, the ring's turn and tilt, without
      // its spin), so skill nodes can be placed along it.
      this.ringFrames.push({
        radius: ring.radius,
        speed: ring.spin,
        quaternion: this.galaxy.quaternion.clone().multiply(holder.quaternion).multiply(new THREE.Quaternion().setFromEuler(spin.rotation)),
      })
    }
  }

  /** Camera-facing glow and lens-flare spikes over the core (stands in for bloom). */
  buildGlow() {
    // Softer centre than a plain bloom, so the golden globe still reads through the glow.
    this.bloomTex = makeBloomTexture([
      [0, 'rgba(255,250,235,0.75)'],
      [0.06, 'rgba(255,238,190,0.55)'],
      [0.17, 'rgba(255,196,90,0.32)'],
      [0.42, 'rgba(255,132,30,0.1)'],
      [1, 'rgba(0,0,0,0)'],
    ])
    this.wideTex = makeBloomTexture([
      [0, 'rgba(255,214,140,0.85)'],
      [0.18, 'rgba(255,150,40,0.38)'],
      [0.5, 'rgba(200,80,10,0.1)'],
      [1, 'rgba(0,0,0,0)'],
    ])
    this.spikeTex = makeSpikeTexture()
    this.spikeTex2 = makeSpikeTexture([
      [20, 0.9, 2],
      [110, 0.55, 2],
      [65, 0.3, 1.5],
    ])
    const sprite = (map, scale, opacity, rotation = 0) => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map,
          transparent: true,
          opacity,
          rotation,
          depthWrite: false,
          depthTest: false,
          blending: THREE.AdditiveBlending,
        }),
      )
      s.scale.setScalar(scale)
      s.renderOrder = 3
      s.userData.base = { scale, opacity }
      this.scene.add(s)
      return s
    }
    // A yellow haze hugging the globe, so its outline dissolves into light.
    this.hazeTex = makeBloomTexture([
      [0, 'rgba(255,244,190,0.9)'],
      [0.28, 'rgba(255,214,90,0.55)'],
      [0.48, 'rgba(255,170,40,0.18)'],
      [1, 'rgba(0,0,0,0)'],
    ])
    this.haze = sprite(this.hazeTex, SHELL_R * 5, 0.75)
    this.wideGlow = sprite(this.wideTex, 17, 0.55)
    this.glow = sprite(this.bloomTex, 8, 0.9)
    this.spike = sprite(this.spikeTex, 9, 0.8, 0.5)
    this.spike2 = sprite(this.spikeTex2, 6.5, 0.55, -0.2)
    this.glowSprites = [this.haze, this.wideGlow, this.glow, this.spike, this.spike2]
  }

  /**
   * The resume: a bright node with a dark ring (so it stands out against the
   * bright gold) floating inside the globe, a "sonar" ring pulsing out of it,
   * and an HTML label button.
   */
  buildResumeNode() {
    this.resumeTex = makeResumeNodeTexture()
    this.sonarTex = makeSonarTexture()
    this.resumeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.resumeTex, transparent: true, depthWrite: false, depthTest: false }),
    )
    this.resumeSprite.renderOrder = 4
    this.resumeSprite.userData = { id: RESUME_ID }
    this.sonar = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.sonarTex,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    this.sonar.renderOrder = 4
    this.scene.add(this.resumeSprite, this.sonar)
    this.resumeLabel = createNodeLabel({
      title: 'My Resume',
      subtitle: 'View · Download',
      ariaLabel: 'Open my resume',
      color: '#fff4d6',
      className: 'scene-label galaxy-label skill-label resume-label',
      onClick: () => this.onResume?.(),
    })
    this.labelLayer.appendChild(this.resumeLabel)
    this.resumeShown = false
    this.setResume({ show: false })
  }

  /**
   * What the resume node offers.
   * @param {{ show: boolean, title?: string, subtitle?: string, ariaLabel?: string, disabled?: boolean }} o
   */
  setResume({ show, title = 'My Resume', subtitle = '', ariaLabel = title, disabled = false }) {
    this.resumeShown = show
    this.resumeEnabled = show && !disabled
    this.resumeSprite.visible = show
    this.sonar.visible = show && !disabled
    this.resumeLabel.querySelector('.galaxy-label-title').textContent = title
    const sub = this.resumeLabel.querySelector('.galaxy-label-sub')
    if (sub) sub.textContent = subtitle
    this.resumeLabel.setAttribute('aria-label', ariaLabel)
    this.resumeLabel.disabled = disabled
    this.resumeLabel.style.display = show ? '' : 'none'
    this.resumeSize = null
  }

  /** Clicks can land on the resume node as well as on skills. @param {PointerEvent} e */
  pick(e) {
    if (this.resumeEnabled) {
      const rect = this.renderer.domElement.getBoundingClientRect()
      this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
      this.raycaster.setFromCamera(this.pointer, this.camera)
      const hit = this.raycaster.intersectObject(this.resumeSprite, false)[0]
      if (hit) return /** @type {THREE.Sprite} */ (hit.object)
    }
    return super.pick(e)
  }

  select(id) {
    if (id === RESUME_ID) this.onResume?.()
    else this.focusNode(id, true)
  }

  // ---------------------------------------------------------------- skills
  /**
   * One glowing node per skill, spread between the golden globe and the orange-red
   * rings: the skills are dealt out in turn to four groups, one circling close to the
   * globe on its own tilted orbits and one riding each ring (spaced evenly round it,
   * moving with the ring's spin).
   * @param {{ id: string, name: string, category: string }[]} skills
   */
  setItems(skills) {
    const { colorOf } = skillCategories(skills)
    this.setNodes(skills, (skill) => ({
      id: skill.id,
      position: new THREE.Vector3(),
      color: colorOf(skill.category),
      title: skill.name,
      ariaLabel: skill.category.trim() ? `${skill.name}, ${skill.category}` : skill.name,
    }))
    const groups = 1 + this.ringFrames.length // group 0 = near the globe, then one per ring
    const count = (g) => Math.ceil((this.nodes.length - g) / groups)
    const golden = Math.PI * (3 - Math.sqrt(5))
    this.nodes.forEach((n, i) => {
      const skill = skills[i]
      const group = i % groups
      const slot = Math.floor(i / groups)
      const around = (Math.PI * 2 * slot) / Math.max(count(group), 1)
      if (group === 0) {
        // Near the globe: each orbit plane turned by the golden angle (and its start
        // point turned back again), so these skills sit evenly round the globe on
        // differently tilted orbits.
        const rnd = seededRandom(skill.id)
        const turn = slot * golden
        n.orbit = {
          ring: -1,
          radius: 2.8 + (slot % 3) * 0.9 + rnd() * 0.3,
          phase: around + turn + (rnd() - 0.5) * 0.3, // Ry(turn) shifts the angle by -turn
          bob: rnd() * Math.PI * 2,
          tilt: new THREE.Quaternion().setFromEuler(new THREE.Euler((((slot * 0.618) % 1) - 0.5) * 1.3, turn, 0, 'YXZ')),
        }
      } else {
        // On a ring, each ring's set turned a little so they don't line up.
        n.orbit = { ring: group - 1, phase: around + group * 0.9 }
      }
      n.orbit.category = skill.category.trim()
      n.fade = 1
      n.labelShown = false
      n.hiddenAt = 0
      if (skill.category.trim()) n.label.title = skill.category.trim()
      n.label.addEventListener('pointerenter', () => (this.labelHover = n.id))
      n.label.addEventListener('pointerleave', () => {
        if (this.labelHover === n.id) this.labelHover = null
      })
    })
    this.placeNodes()
    this.setFilter(this.filter)
  }

  /** Dim every skill outside `category` (null = show all). @param {string | null} category */
  setFilter(category) {
    this.filter = category
    for (const n of this.nodes) {
      n.dim = category !== null && n.orbit.category !== category
      n.sprite.material.opacity = (n.dim ? 0.15 : 1) * (n.fade ?? 1)
      n.label.classList.toggle('is-dim', n.dim)
    }
  }

  placeNodes() {
    const t = this.orbitTime
    for (const n of this.nodes) {
      const o = n.orbit
      if (o.ring < 0) {
        // Near the globe. Slower further out, roughly like real orbits; a lap takes about a minute.
        const a = o.phase + t * 0.1 * (2.8 / o.radius) ** 1.5
        n.sprite.position
          .set(Math.cos(a) * o.radius, Math.sin(this.time * 0.6 + o.bob) * 0.14, Math.sin(a) * o.radius)
          .applyQuaternion(o.tilt)
        continue
      }
      const ring = this.ringFrames[o.ring]
      // Along the ring, at the ring's own spin speed (so the node rides it).
      const a = o.phase + t * ring.speed
      n.sprite.position.set(Math.cos(a) * ring.radius, Math.sin(a) * ring.radius, 0).applyQuaternion(ring.quaternion)
    }
  }

  /** Skills keep orbiting, so selecting one doesn't move the camera: it just reports it. */
  focusNode(id, open = true) {
    if (open) this.onSelect?.(id)
  }

  /** While a dialog is open, stop drawing altogether (nothing behind it needs to move). */
  setPaused(paused) {
    this.paused = paused
  }

  // ---------------------------------------------------------------- frame
  tick() {
    if (this.paused) {
      this.raf = requestAnimationFrame(this.tick)
      this.clock.getDelta() // don't let the time jump when drawing resumes
      return
    }
    super.tick()
  }

  /**
   * How much the camera is moving right now (drag, zoom or pan), eased into
   * `this.motion`, plus a damped spring that overshoots and wobbles back. The
   * spring leaves zooming out, so scrolling never moves the disk, rings or globe.
   * @param {number} dt
   */
  measureMotion(dt) {
    const cam = this.camera.position
    const dist = cam.distanceTo(this.controls.target)
    let target = 0
    let turn = 0
    if (this.lastDist > 0 && dt > 0) {
      const moved = cam.distanceTo(this.lastCam) / Math.max(dist, 1)
      const zoomed = Math.abs(dist - this.lastDist) / Math.max(dist, 1)
      target = Math.min(1, ((moved + zoomed * 1.5) / dt) * 0.9)
      // Zooming changes the distance to the focus point; turning and panning don't.
      // (The opening fly-out isn't the visitor zooming, so it still sets things ringing.)
      const opening = this.time < this.introDuration * this.speed + 0.2
      if (zoomed < 1e-4 || opening) turn = target
    }
    this.lastCam.copy(cam)
    this.lastDist = dist
    // Builds quickly, fades over about a second.
    const follow = (value, goal) => value + (goal - value) * Math.min(1, dt * (goal > value ? 9 : 1.6))
    this.motion = follow(this.motion, target)
    this.turning = follow(this.turning, turn)
    // Spring towards the energy: ~1.2 wobbles per second, lightly damped. (With "reduce
    // motion" on, update() uses it only for brightness, never to move or bend anything.)
    this.springV += ((this.turning - this.springX) * 60 - this.springV * 4.5) * dt
    this.springX += this.springV * dt
  }

  update(dt, t) {
    this.frame++
    this.measureMotion(dt)
    const m = this.motion
    const spring = THREE.MathUtils.clamp(this.springX, -0.4, 1.5)
    // Shape changes (swell, bend, echo rings) only without "reduce motion"; glow always reacts.
    const wobble = this.reducedMotion ? 0 : spring
    // The video's pulse: 0.5 + 0.5 sin(2.15 t) drives the glow ("bloom") strength;
    // camera motion adds to it.
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.15)
    const glow = 0.8 + 0.4 * pulse + m * 0.5 + Math.max(0, spring) * 0.5

    for (const layer of this.globeLayers) {
      layer.material.uniforms.uTime.value = t * layer.userData.speed
      layer.material.uniforms.uIntensity.value = 0.85 + 0.25 * pulse + m * 0.7
    }
    this.globe.scale.setScalar(1 + 0.035 * Math.sin(t * 2.15) + 0.14 * wobble)
    this.streamMat.uniforms.uTime.value = t
    this.streamMat.uniforms.uMotion.value = Math.max(0, wobble)
    this.streamMat.uniforms.uOpacity.value = 0.85 + m * 0.4
    this.swirlMat.uniforms.uTime.value = t
    this.swirlMat.uniforms.uMotion.value = Math.max(0, wobble)
    this.swirlMat.uniforms.uOpacity.value = 0.9 + m * 0.4
    // The lines slowly turn with the galaxy.
    this.streams.rotation.y += dt * 0.04 * this.speed
    this.swirls.rotation.y += dt * 0.02 * this.speed
    this.rayMat.uniforms.uTime.value = t
    this.rayMat.uniforms.uOpacity.value = 0.8 + 0.2 * pulse + m * 0.5
    for (const mat of this.ringMats) {
      mat.uniforms.uTime.value = t
      mat.uniforms.uMotion.value = Math.max(0, wobble) // bends and swells the ring
      mat.uniforms.uHeat.value = Math.max(0, spring) // brightens it
    }
    for (const r of this.rings) {
      r.spin.rotation.z += dt * r.speed * this.speed
      for (const echo of r.echoes) {
        echo.material.uniforms.uOpacity.value = this.reducedMotion ? 0 : Math.min(0.75, this.turning * 0.9)
        echo.scale.setScalar(1 + 0.045 * Math.max(0, wobble))
      }
    }
    for (const j of this.jets) j.material.uniforms.uTime.value = t
    this.coreGroup.rotation.y += dt * 0.05 * this.speed

    for (const s of this.glowSprites) {
      const { scale, opacity } = s.userData.base
      s.material.opacity = Math.min(1, opacity * glow)
      s.scale.setScalar(scale * (0.92 + 0.1 * pulse + 0.3 * Math.max(0, wobble)))
    }

    // The resume node drifts slowly round inside the globe, with a sonar ping.
    if (this.resumeShown) {
      const a = t * 0.25
      this.resumeSprite.position.set(Math.cos(a) * 0.8, 0.35 + Math.sin(a * 1.7) * 0.15, Math.sin(a) * 0.8 + 0.3)
      this.resumeSprite.scale.setScalar(0.6 * (1 + Math.sin(t * 3) * 0.06) * (this.hovered === this.resumeSprite ? 1.25 : 1))
      const ping = (t * 0.6) % 1
      this.sonar.position.copy(this.resumeSprite.position)
      this.sonar.scale.setScalar(0.5 + ping * 1.3)
      this.sonar.material.opacity = (1 - ping) * 0.9
    }
    this.spike.material.rotation = 0.5 + Math.sin(t * 0.21) * 0.08
    this.spike2.material.rotation = -0.2 - t * 0.015

    this.machine.update(t, dt)
    this.stars.update(dt, t, this.camera)
    this.nearStars.update(t)

    // Skills drift on their orbits; they ease to a stop while you point at one.
    const hovering = this.hovered !== null || this.labelHover !== null
    this.orbitRate += ((hovering ? 0 : 1) - this.orbitRate) * Math.min(1, dt * 5)
    this.orbitTime += dt * this.orbitRate * this.speed
    this.placeNodes()
  }

  updateLabels() {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    const cam = this.camera
    const camDist = cam.position.length()

    // Screen-space circle of the globe: skills passing behind it are hidden.
    this.tmp.set(0, 0, 0).project(cam)
    const gx = (this.tmp.x * 0.5 + 0.5) * w
    const gy = (-this.tmp.y * 0.5 + 0.5) * h
    const fov = THREE.MathUtils.degToRad(cam.fov)
    const gr = this.tmp.z < 1 ? (GLOBE_R * this.globe.scale.x * h) / (2 * Math.tan(fov / 2) * Math.max(camDist, 0.01)) : 0

    // The resume label always gets its place first.
    const placed = []
    if (this.resumeShown) {
      this.resumeSprite.getWorldPosition(this.tmp).project(cam)
      const rx = (this.tmp.x * 0.5 + 0.5) * w
      const ry = (-this.tmp.y * 0.5 + 0.5) * h
      const onScreen = this.tmp.z < 1 && Math.abs(this.tmp.x) < 1.15 && Math.abs(this.tmp.y) < 1.15
      // Sits just right of the globe's edge, level with the node, so it never covers the globe.
      const lx = Math.max(rx + 14, gx + gr * 0.55)
      this.resumeLabel.style.transform = `translate(${lx}px, ${ry}px) translate(0, -50%)`
      this.resumeLabel.style.opacity = onScreen ? '1' : '0'
      this.resumeLabel.style.pointerEvents = onScreen ? 'auto' : 'none'
      if (!this.resumeSize || this.frame % 120 === 1) this.resumeSize = { w: this.resumeLabel.offsetWidth, h: this.resumeLabel.offsetHeight }
      if (onScreen) placed.push({ left: lx - 8, right: lx + this.resumeSize.w + 8, top: ry - this.resumeSize.h / 2 - 4, bottom: ry + this.resumeSize.h / 2 + 4 })
    }

    const { fadeRange, minOpacity } = this.labelOptions
    const remeasure = this.frame % 120 === 1
    const now = performance.now()
    const dt = Math.min(0.1, (now - (this.lastLabelTime ?? now)) / 1000)
    this.lastLabelTime = now
    const shown = []
    for (const n of this.nodes) {
      n.sprite.getWorldPosition(this.tmp)
      const dist = this.tmp.distanceTo(cam.position)
      this.tmp.project(cam)
      const x = (this.tmp.x * 0.5 + 0.5) * w
      const y = (-this.tmp.y * 0.5 + 0.5) * h
      // Behind the globe the dot fades out (and back in) over about a quarter of a
      // second instead of vanishing in one frame.
      const behindGlobe = dist > camDist && Math.hypot(x - gx, y - gy) < gr
      n.fade += ((behindGlobe ? 0 : 1) - n.fade) * Math.min(1, dt * 12)
      n.sprite.material.opacity = (n.dim ? 0.15 : 1) * n.fade
      n.sprite.visible = n.fade > 0.02
      const visible = this.tmp.z < 1 && Math.abs(this.tmp.x) < 1.15 && Math.abs(this.tmp.y) < 1.15 && !behindGlobe
      if (!visible) {
        this.hideLabel(n, now)
        continue
      }
      const near = THREE.MathUtils.clamp(1 - (dist - camDist + 4) / fadeRange, minOpacity, 1)
      if (!n.size || remeasure) n.size = { w: n.label.offsetWidth, h: n.label.offsetHeight }
      shown.push({ n, x, y, dist, near })
    }

    // Declutter. Labels are placed in order: the one you're pointing at, then labels
    // already showing (so two overlapping labels don't keep swapping places), then
    // the nearest. Each label tries the right of its dot, then the left (so the resume
    // label or a neighbour only hides it when both sides are taken); a label that has
    // just been hidden waits a moment, and needs a little clear space, before coming
    // back, so it doesn't flicker at the edge of an overlap.
    shown.sort((a, b) => {
      if (a.n.id === this.labelHover) return -1
      if (b.n.id === this.labelHover) return 1
      if (a.n.labelShown !== b.n.labelShown) return a.n.labelShown ? -1 : 1
      return a.dist - b.dist
    })
    const hits = (r, p, pad) => r.left - pad < p.right && r.right + pad > p.left && r.top - pad < p.bottom && r.bottom + pad > p.top
    for (const s of shown) {
      const { n, x, y } = s
      const top = y - n.size.h / 2
      const bottom = y + n.size.h / 2
      const right = { left: x - 9, right: x - 9 + n.size.w, top, bottom, flip: false }
      const left = { left: x + 9 - n.size.w, right: x + 9, top, bottom, flip: true }
      // Prefer the side it's on now; a side that would run off the screen is skipped.
      // If neither side fits, the label slides just enough to stay on screen (or, when
      // the dot itself is past the edge, fades out).
      const fits = (b) => b.left >= 6 && b.right <= w - 6
      let sides = (n.flipped ? [left, right] : [right, left]).filter(fits)
      if (!sides.length) {
        if (x < 0 || x > w) {
          this.hideLabel(n, now)
          this.positionLabel(n, x, y, s.near)
          continue
        }
        const dx = Math.max(6 - right.left, Math.min(0, w - 6 - right.right))
        sides = [{ ...right, left: right.left + dx, right: right.right + dx, dx }]
      }
      const pad = n.labelShown ? 0 : 6
      const waiting = !n.labelShown && n.id !== this.labelHover && now - n.hiddenAt < 300
      const box = waiting ? null : sides.find((b) => !placed.some((p) => hits(b, p, pad)))
      if (!box) {
        this.hideLabel(n, now)
        // Keep it moving with its dot while it fades out.
        this.positionLabel(n, x, y, s.near)
        continue
      }
      placed.push(box)
      n.flipped = box.flip
      n.labelShown = true
      this.positionLabel(n, x + (box.dx ?? 0), y, s.near)
      n.label.style.opacity = String(s.near)
      n.label.style.pointerEvents = 'auto'
    }
  }

  /** @param {any} n @param {number} x @param {number} y @param {number} near */
  positionLabel(n, x, y, near) {
    n.label.classList.toggle('is-flipped', !!n.flipped)
    const shift = n.flipped ? 'calc(-100% + 9px)' : '-9px'
    n.label.style.transform = `translate(${x}px, ${y}px) translate(${shift}, -50%) scale(${0.9 + near * 0.12})`
  }

  /** Fades a label out (CSS does the fade) and remembers when, for the comeback delay. @param {any} n @param {number} now */
  hideLabel(n, now) {
    if (n.labelShown) n.hiddenAt = now
    n.labelShown = false
    n.label.style.opacity = '0'
    n.label.style.pointerEvents = 'none'
  }

  render() {
    if (this.lens) this.lens.render(this.camera, this.time)
    else super.render()
  }

  resize() {
    super.resize()
    this.lens?.resize()
    const { clientWidth: w, clientHeight: h } = this.container
    if (w && h) this.stars?.fit(w, h, this.camera.fov)
  }

  disposeScene() {
    this.lens?.dispose()
    this.machine.dispose()
    this.stars.dispose()
    this.nearStars.dispose()
    ;[this.coreGeo, this.streamGeo, this.swirlGeo, this.rayGeo, ...this.ringGeos].forEach((g) => g.dispose())
    ;[this.coreMat, this.streamMat, this.swirlMat, this.rayMat, ...this.ringMats].forEach((m) => m.dispose())
    for (const layer of this.globeLayers) {
      layer.geometry.dispose()
      layer.material.dispose()
    }
    this.resumeSprite.material.dispose()
    this.sonar.material.dispose()
    this.resumeTex.dispose()
    this.sonarTex.dispose()
    this.resumeLabel.remove()
    for (const j of this.jets) {
      j.geometry.dispose()
      j.material.dispose()
    }
    for (const s of this.glowSprites) s.material.dispose()
    ;[this.bloomTex, this.wideTex, this.hazeTex, this.spikeTex, this.spikeTex2].forEach((t) => t.dispose())
  }
}
