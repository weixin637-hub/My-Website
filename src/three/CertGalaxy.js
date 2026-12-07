import * as THREE from 'three'
import { makeGlowTexture } from './textures'
import { OrbitNodeScene } from './OrbitNodeScene'

const PARAMS = {
  radius: 7,
  branches: 3,
  spin: 1.05,
  randomness: 0.38,
  randomnessPower: 3,
  insideColor: '#ffbe73',
  outsideColor: '#c0307a',
}

const NODE_COLORS = ['#ffd6a5', '#ffb3e6', '#c8b6ff', '#a5f3fc', '#fde68a', '#fbcfe8']

const pointVertex = /* glsl */ `
  uniform float uSize;
  attribute float aScale;
  attribute vec3 aColor;
  varying vec3 vColor;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * aScale / -mv.z;
    vColor = aColor;
  }
`
const roundFragment = /* glsl */ `
  varying vec3 vColor;
  void main() {
    float d = distance(gl_PointCoord, vec2(0.5));
    float strength = pow(1.0 - clamp(d * 2.0, 0.0, 1.0), 3.0);
    gl_FragColor = vec4(vColor * strength, 1.0);
  }
`
const squareFragment = /* glsl */ `
  varying vec3 vColor;
  void main() {
    vec2 q = abs(gl_PointCoord - 0.5);
    float edge = 1.0 - smoothstep(0.38, 0.5, max(q.x, q.y));
    gl_FragColor = vec4(vColor * edge * 0.75, 1.0);
  }
`

function pointsMaterial(size, fragmentShader) {
  return new THREE.ShaderMaterial({
    uniforms: { uSize: { value: size } },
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
      glowColors: ['rgba(255,255,255,1)', 'rgba(255,200,240,0.5)'],
      node: { scale: 0.9, twinkleSpeed: 2, hoverScale: 1.35, focusDistance: 3.2, minFocusElevation: 0.35 },
      label: { fadeRange: 14, minOpacity: 0.35, compactBeyond: 16 },
    })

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
        const r = Math.pow(Math.random(), 1.35) * radius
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
    this.dust = new THREE.Points(this.dustGeo, pointsMaterial(26 * this.pixelRatio, roundFragment))
    this.galaxy.add(this.dust)

    // Chunky square "pixels" scattered through a thicker disk (from the references).
    this.blockGeo = make(squareCount, 2.2, 0.8, 2.6, 0.35)
    const p = this.blockGeo.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * 3 + (Math.random() - 0.5) * 1.2)
    this.blocks = new THREE.Points(this.blockGeo, pointsMaterial(30 * this.pixelRatio, squareFragment))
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
    this.bg = new THREE.Points(this.bgGeo, pointsMaterial(60 * this.pixelRatio, roundFragment))
    this.scene.add(this.bg)
  }

  /**
   * Place one glowing star per certificate along the spiral arms.
   * @param {{ id: string, name: string, issuer?: string }[]} certs
   */
  setCerts(certs) {
    const { radius, branches, spin } = PARAMS
    this.setNodes(certs, (cert, i, all) => {
      // Index 0 (e.g. newest) sits nearest the core.
      const r = 1.3 + ((i + 0.5) / Math.max(all.length, 1)) * (radius - 2.2)
      const angle = ((i % branches) / branches) * Math.PI * 2 + r * spin
      return {
        id: cert.id,
        position: new THREE.Vector3(Math.cos(angle) * r, 0.12 + (i % 2) * 0.1, Math.sin(angle) * r),
        color: NODE_COLORS[i % NODE_COLORS.length],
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

  update(dt, t) {
    if (!this.reducedMotion && !this.paused) {
      this.galaxy.rotation.y += dt * 0.035
      this.bg.rotation.y += dt * 0.004
    }
    if (!this.reducedMotion) this.core.material.opacity = 0.85 + Math.sin(t * 0.8) * 0.15
  }

  disposeScene() {
    ;[this.dustGeo, this.blockGeo, this.bgGeo].forEach((g) => g.dispose())
    ;[this.dust, this.blocks, this.bg].forEach((p) => p.material.dispose())
    this.core.material.dispose()
    this.coreTex.dispose()
  }
}
