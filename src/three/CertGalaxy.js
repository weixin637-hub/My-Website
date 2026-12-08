import * as THREE from 'three'
import { makeGlowTexture } from './textures'
import { OrbitNodeScene } from './OrbitNodeScene'
import { CERT_NODE_COLORS } from './palettes'
import { pointVertex, roundFragment, squareFragment } from './shaders/galaxy'

// The spiral spans radius 10.5 so it fills the screen (it was 7). spin is
// scaled down to match, so the arms keep the same shape, just bigger.
const PARAMS = {
  radius: 10.5,
  branches: 3,
  spin: 0.7,
  randomness: 0.38,
  randomnessPower: 3,
  insideColor: '#ffbe73',
  outsideColor: '#c0307a',
}

/** How fast the disc swirls (see shaders/galaxy.js): a particle at distance r turns at SWIRL / (r + 0.6) rad/s. */
const SWIRL = 0.5
/** Seconds before each half of the particles restarts on the arms. */
const SWIRL_LIFE = 40
/** Furthest a certificate star sits from the centre. */
const NODE_MAX_RADIUS = 6.8

/** Angular speed of the swirl at distance r (matches the shader). @param {number} r */
const swirlRate = (r) => SWIRL / (r + 0.6)

/**
 * @param {number} size
 * @param {string} fragmentShader
 * @param {{ time: { value: number }, swirl: { value: number } }} shared  Clocks shared by every layer.
 * @param {number} speed  Swirl speed for this layer (0 = twinkle only, for the background stars).
 */
function pointsMaterial(size, fragmentShader, shared, speed) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSize: { value: size },
      uTime: shared.time,
      uSwirl: shared.swirl,
      uSpeed: { value: speed },
      uLife: { value: SWIRL_LIFE },
    },
    vertexShader: pointVertex,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
}

/**
 * Interactive spiral galaxy (three.js). Each certificate is a glowing star on
 * a spiral arm with a clickable HTML label. Drag to orbit, wheel to zoom
 * (towards the cursor), right-drag / two-finger drag to pan.
 * Camera, controls, nodes and labels come from OrbitNodeScene.
 */
export class CertGalaxy extends OrbitNodeScene {
  constructor(container, labelLayer, { onSelect, reducedMotion = false } = {}) {
    super(container, labelLayer, {
      onSelect,
      reducedMotion,
      clearColor: '#05030c',
      homeCamera: new THREE.Vector3(0, 5.2, 9.5),
      introCamera: new THREE.Vector3(0, 16, 22),
      introDuration: 2.6,
      maxDistance: 26,
      maxPolarAngle: Math.PI * 0.82,
      // With reduced motion the galaxy keeps swirling, but slower (the vortex does the same).
      reducedMotionSpeed: 0.4,
      glowColors: ['rgba(255,255,255,1)', 'rgba(255,200,240,0.5)'],
      node: { scale: 0.9, twinkleSpeed: 2, hoverScale: 1.35, focusDistance: 3.2, minFocusElevation: 0.35 },
      label: { fadeRange: 14, minOpacity: 0.35, compactBeyond: 16 },
    })

    // Clocks shared by every layer (see shaders/galaxy.js). The swirl clock
    // stops while a certificate is open, as the old rotation did.
    this.shared = { time: { value: 0 }, swirl: { value: 0 } }
    this.pulseStart = -10

    this.galaxy = new THREE.Group()
    this.scene.add(this.galaxy)
    this.buildGalaxy(this.mobile ? 32000 : 70000, this.mobile ? 500 : 1100)
    this.buildBackground(this.mobile ? 1500 : 3000)
    this.galaxy.add(this.nodeGroup)

    this.start()
  }

  buildGalaxy(count, squareCount) {
    const { radius, branches, spin, randomness, randomnessPower } = PARAMS
    const inside = new THREE.Color(PARAMS.insideColor)
    const outside = new THREE.Color(PARAMS.outsideColor)
    const violet = new THREE.Color('#8b5cf6')

    const make = (n, spread, sizeMin, sizeMax, colorJitter) => {
      const pos = new Float32Array(n * 3)
      const col = new Float32Array(n * 3)
      const scale = new Float32Array(n)
      for (let i = 0; i < n; i++) {
        // 1.1: particles spread fairly evenly outwards, so the wide outer arms are filled in.
        const r = Math.pow(Math.random(), 1.1) * radius
        const branch = ((i % branches) / branches) * Math.PI * 2
        const angle = branch + r * spin
        const rnd = () => Math.pow(Math.random(), randomnessPower) * (Math.random() < 0.5 ? 1 : -1) * randomness * (r + 0.4) * spread
        pos[i * 3] = Math.cos(angle) * r + rnd()
        pos[i * 3 + 1] = rnd() * 0.45
        pos[i * 3 + 2] = Math.sin(angle) * r + rnd()

        const c = inside.clone().lerp(outside, r / radius)
        if (Math.random() < colorJitter) c.lerp(violet, 0.6)
        col[i * 3] = c.r
        col[i * 3 + 1] = c.g
        col[i * 3 + 2] = c.b
        scale[i] = sizeMin + Math.random() * (sizeMax - sizeMin)
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
      geo.setAttribute('aScale', new THREE.BufferAttribute(scale, 1))
      return geo
    }

    this.dustGeo = make(count, 1, 0.3, 1.1, 0.2)
    this.dust = new THREE.Points(this.dustGeo, pointsMaterial(26 * this.pixelRatio, roundFragment, this.shared, SWIRL))
    this.galaxy.add(this.dust)

    // Chunky square "pixels" scattered through a thicker disk (from the references).
    this.blockGeo = make(squareCount, 2.2, 0.8, 2.6, 0.35)
    const p = this.blockGeo.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 3 + (Math.random() - 0.5) * 1.2)
    this.blocks = new THREE.Points(this.blockGeo, pointsMaterial(30 * this.pixelRatio, squareFragment, this.shared, SWIRL))
    this.galaxy.add(this.blocks)

    // Bright core
    this.coreTex = makeGlowTexture('rgba(255,246,225,1)', 'rgba(255,170,90,0.55)', 256)
    this.core = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.coreTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    )
    this.core.scale.setScalar(3.4)
    this.galaxy.add(this.core)
  }

  buildBackground(count) {
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const scale = new Float32Array(count)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(40 + Math.random() * 50)
      pos.set([v.x, v.y, v.z], i * 3)
      c.setHSL(0.7 + Math.random() * 0.15, 0.6, 0.75 + Math.random() * 0.2)
      col.set([c.r, c.g, c.b], i * 3)
      scale[i] = 0.8 + Math.random() * 1.8
    }
    this.bgGeo = new THREE.BufferGeometry()
    this.bgGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.bgGeo.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    this.bgGeo.setAttribute('aScale', new THREE.BufferAttribute(scale, 1))
    this.bg = new THREE.Points(this.bgGeo, pointsMaterial(60 * this.pixelRatio, roundFragment, this.shared, 0))
    this.scene.add(this.bg)
  }

  /**
   * Place one glowing star per certificate along the spiral arms.
   * @param {{ id: string, name: string, issuer?: string }[]} certs
   */
  setCerts(certs) {
    const { branches, spin } = PARAMS
    this.setNodes(certs, (cert, i, all) => {
      // Index 0 (e.g. newest) sits nearest the core.
      // Certificates sit within the inner part of the disc, so they stay on screen.
      const r = 1.3 + ((i + 0.5) / Math.max(all.length, 1)) * (NODE_MAX_RADIUS - 1.3)
      const angle = ((i % branches) / branches) * Math.PI * 2 + r * spin
      return {
        id: cert.id,
        position: new THREE.Vector3(Math.cos(angle) * r, 0.12 + (i % 2) * 0.1, Math.sin(angle) * r),
        color: CERT_NODE_COLORS[i % CERT_NODE_COLORS.length],
        title: cert.name,
        subtitle: cert.issuer,
        ariaLabel: `Open certificate: ${cert.name}`,
      }
    })
  }

  /** Generic name used by OrbitSceneView. */
  setItems(certs) {
    this.setCerts(certs)
  }

  /**
   * Certificate stars orbit with the swirl, at the speed of the particles
   * around them, so they stay in the moving disc.
   */
  orbitNodes() {
    const clock = this.shared.swirl.value
    for (const n of this.nodes) {
      const pos = n.sprite.position
      let orbit = n.sprite.userData.orbit
      if (!orbit) {
        // First time seen: remember where it is now, as a radius and an angle.
        const r = Math.hypot(pos.x, pos.z)
        orbit = n.sprite.userData.orbit = { r, angle: Math.atan2(pos.z, pos.x) + swirlRate(r) * clock }
      }
      const a = orbit.angle - swirlRate(orbit.r) * clock
      pos.x = Math.cos(a) * orbit.r
      pos.z = Math.sin(a) * orbit.r
    }
  }

  /** Opening a certificate makes the core pulse once (as the vortex core does). */
  onNodeOpened() {
    this.pulseStart = this.time
  }

  update(dt, t) {
    this.shared.time.value = t
    if (!this.paused) {
      this.shared.swirl.value += dt * this.speed
      if (!this.reducedMotion) this.bg.rotation.y += dt * 0.004
    }
    this.orbitNodes()
    // The core's glow breathes, and flares briefly when a certificate is opened.
    // Its size only changes when motion is allowed.
    const age = t - this.pulseStart
    const pulse = age > 0 && age < 1.5 ? Math.sin(Math.PI * (age / 1.5)) : 0
    this.core.material.opacity = Math.min(1, 0.85 + Math.sin(t * 0.8) * 0.15 + pulse * 0.2)
    if (!this.reducedMotion) this.core.scale.setScalar(3.4 * (1 + Math.sin(t * 0.8) * 0.05 + pulse * 0.3))
  }

  disposeScene() {
    ;[this.dustGeo, this.blockGeo, this.bgGeo].forEach((g) => g.dispose())
    ;[this.dust, this.blocks, this.bg].forEach((p) => p.material.dispose())
    this.core.material.dispose()
    this.coreTex.dispose()
  }
}
