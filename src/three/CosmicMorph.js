import * as THREE from 'three'
import { makeGlowTexture } from './textures'

/*
 * Home page background: a cosmic particle system that morphs between three
 * forms as the page scrolls (inspired by the reference video):
 *   0. violet orbit disk with a cyan jet   (top of the page)
 *   1. cyan spiral galaxy                  (middle)
 *   2. golden star with a blue disk + jets (bottom)
 *
 * Performance: every target shape is computed once; the per-frame work is
 * just a few uniforms. Morphing, swirl and rotation all run in the vertex
 * shader, so scrolling never touches the particle buffers.
 */

const SHAPE_TINTS = [
  { glow: '#8b5cf6', clear: '#07040f' },
  { glow: '#22d3ee', clear: '#02090f' },
  { glow: '#f59e0b', clear: '#0b0603' },
]

const vertexShader = /* glsl */ `
uniform float uProgress;
uniform float uTime;
uniform float uSize;
attribute vec3 aPosB;
attribute vec3 aPosC;
attribute vec3 aColA;
attribute vec3 aColB;
attribute vec3 aColC;
attribute float aRand;
varying vec3 vColor;
varying float vAlpha;

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

void main() {
  float p = clamp(uProgress, 0.0, 2.0);
  // Staggered per particle so each morph ripples through the cloud.
  float d = aRand * 0.3;
  float f1 = smoothstep(0.0, 1.0, clamp((p - d) / 0.7, 0.0, 1.0));
  float f2 = smoothstep(0.0, 1.0, clamp((p - 1.0 - d) / 0.7, 0.0, 1.0));

  vec3 pos = mix(mix(position, aPosB, f1), aPosC, f2);
  vec3 col = mix(mix(aColA, aColB, f1), aColC, f2);

  // Mid-transition chaos: particles swirl outward, then settle into the new form.
  float m = sin(3.14159265 * f1) + sin(3.14159265 * f2);
  pos.xz = rot(m * (1.2 + aRand * 2.4)) * pos.xz;
  pos += normalize(pos + vec3(0.0001)) * m * (0.4 + aRand * 1.2);
  pos.y += sin(aRand * 40.0 + uTime * 0.8) * m * 0.5;

  // Continuous rotation; the galaxy spins faster near its core.
  float r = length(pos.xz);
  float galaxy = f1 * (1.0 - f2);
  pos.xz = rot(uTime * (0.12 + galaxy * 0.35 / (0.6 + r * 0.45))) * pos.xz;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.45 + aRand) / -mv.z;
  vColor = col;
  vAlpha = 1.0 - clamp(m, 0.0, 1.0) * 0.45;
}
`

const fragmentShader = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = distance(gl_PointCoord, vec2(0.5));
  float a = pow(1.0 - clamp(d * 2.0, 0.0, 1.0), 2.6);
  gl_FragColor = vec4(vColor * a * vAlpha, 1.0);
}
`

const rand = (a, b) => a + Math.random() * (b - a)
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5

function buildShapes(count) {
  const A = new Float32Array(count * 3)
  const B = new Float32Array(count * 3)
  const C = new Float32Array(count * 3)
  const cA = new Float32Array(count * 3)
  const cB = new Float32Array(count * 3)
  const cC = new Float32Array(count * 3)
  const R = new Float32Array(count)
  const col = new THREE.Color()

  for (let i = 0; i < count; i++) {
    const u = i / count
    R[i] = Math.random()

    // ---- A: violet contour-line orbit disk, bright core, cyan jet ----
    if (u < 0.68) {
      const ring = Math.floor(Math.random() * 26)
      const rr = 0.55 + ring * 0.11 + gauss() * 0.02
      const th = Math.random() * Math.PI * 2
      const wobble = Math.sin(th * 3 + ring * 0.7) * 0.12 + Math.sin(th * 5 + ring) * 0.05
      A.set([Math.cos(th) * rr, wobble * (rr / 3), Math.sin(th) * rr], i * 3)
      col.setHSL(0.74 + Math.random() * 0.06, 0.85, 0.45 + (1 - rr / 3.5) * 0.3)
    } else if (u < 0.84) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(Math.abs(gauss()) * 0.55)
      A.set([v.x, v.y, v.z], i * 3)
      col.setHSL(0.8, 0.7, 0.75)
    } else {
      const y = rand(-5.5, 5.5)
      A.set([gauss() * 0.025, y, gauss() * 0.025], i * 3)
      col.setHSL(0.48, 0.9, 0.62 * (1 - Math.abs(y) / 7))
    }
    cA.set([col.r, col.g, col.b], i * 3)

    // ---- B: cyan two-arm spiral galaxy ----
    {
      const radius = Math.pow(Math.random(), 1.6) * 3.8
      const branch = (i % 2) * Math.PI
      const spin = radius * 1.35
      const spread = Math.pow(Math.random(), 2.4) * (Math.random() < 0.5 ? 1 : -1) * 0.45 * (radius + 0.3)
      const th = branch + spin
      B.set(
        [Math.cos(th) * radius + spread, gauss() * 0.06 * (1 + radius * 0.1), Math.sin(th) * radius + spread * 0.6],
        i * 3,
      )
      const t = radius / 3.8
      col.setHSL(0.5 + t * 0.03, 0.85 * Math.min(1, t * 3), 0.85 - t * 0.38)
      cB.set([col.r, col.g, col.b], i * 3)
    }

    // ---- C: golden star, deep-blue disk, faint hourglass jets ----
    if (u < 0.45) {
      const v = new THREE.Vector3().randomDirection()
      const s = Math.pow(Math.random(), 0.35)
      C.set([v.x * 1.05 * s, v.y * 1.4 * s, v.z * 1.05 * s], i * 3)
      col.setHSL(0.1 + Math.random() * 0.03, 0.95, 0.5 + (1 - s) * 0.4)
    } else if (u < 0.82) {
      const rr = rand(1.5, 4.4)
      const th = Math.random() * Math.PI * 2
      C.set([Math.cos(th) * rr, gauss() * 0.05, Math.sin(th) * rr], i * 3)
      col.setHSL(0.64, 0.75, 0.32 - (rr - 1.5) * 0.04)
    } else {
      const y = rand(-4.2, 4.2)
      const rr = 0.2 + Math.abs(y) * 0.42
      const th = Math.random() * Math.PI * 2
      C.set([Math.cos(th) * rr, y, Math.sin(th) * rr], i * 3)
      col.setHSL(0.09, 0.9, 0.35 * (1 - Math.abs(y) / 5))
    }
    cC.set([col.r, col.g, col.b], i * 3)
  }
  return { A, B, C, cA, cB, cC, R }
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Page scroll fraction (0..1) -> morph progress (0..2), holding each form for a while. */
export function scrollToProgress(f) {
  return smooth(0.12, 0.42, f) + smooth(0.58, 0.88, f)
}

export class CosmicMorph {
  constructor(container, { reducedMotion = false } = {}) {
    this.container = container
    this.reducedMotion = reducedMotion
    this.progress = 0
    this.target = 0
    this.time = 0
    this.clock = new THREE.Clock()
    this.colA = new THREE.Color()
    this.colB = new THREE.Color()

    const w = window.innerWidth
    const h = window.innerHeight
    const mobile = w < 768
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
    this.renderer.setPixelRatio(this.pixelRatio)
    this.renderer.setSize(w, h)
    this.renderer.setClearColor(SHAPE_TINTS[0].clear, 1)
    container.appendChild(this.renderer.domElement)
    this.renderer.domElement.setAttribute('aria-hidden', 'true')

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 200)
    this.camera.position.set(0, 2.6, 8.6)
    this.camera.lookAt(0, 0, 0)

    // Morphing particles
    const count = mobile ? 18000 : 42000
    const s = buildShapes(count)
    this.geo = new THREE.BufferGeometry()
    this.geo.setAttribute('position', new THREE.BufferAttribute(s.A, 3))
    this.geo.setAttribute('aPosB', new THREE.BufferAttribute(s.B, 3))
    this.geo.setAttribute('aPosC', new THREE.BufferAttribute(s.C, 3))
    this.geo.setAttribute('aColA', new THREE.BufferAttribute(s.cA, 3))
    this.geo.setAttribute('aColB', new THREE.BufferAttribute(s.cB, 3))
    this.geo.setAttribute('aColC', new THREE.BufferAttribute(s.cC, 3))
    this.geo.setAttribute('aRand', new THREE.BufferAttribute(s.R, 1))
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 12)
    this.mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uSize: { value: (mobile ? 46 : 38) * this.pixelRatio },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.points = new THREE.Points(this.geo, this.mat)
    this.group = new THREE.Group()
    this.group.rotation.z = -0.08
    this.group.add(this.points)
    this.scene.add(this.group)

    // Soft "bloom" glow behind the core, tinted per form
    this.glowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.35)', 256)
    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }),
    )
    this.glow.scale.setScalar(4.5)
    this.scene.add(this.glow)

    // Distant static stars
    const starCount = mobile ? 900 : 1800
    const sp = new Float32Array(starCount * 3)
    for (let i = 0; i < starCount; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(rand(30, 80))
      sp.set([v.x, v.y, v.z], i * 3)
    }
    this.starGeo = new THREE.BufferGeometry()
    this.starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3))
    this.starMat = new THREE.PointsMaterial({
      size: 0.35,
      map: this.glowTex,
      color: '#cfd8ff',
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.stars = new THREE.Points(this.starGeo, this.starMat)
    this.scene.add(this.stars)

    this.onResize = () => {
      const w2 = window.innerWidth
      const h2 = window.innerHeight
      this.camera.aspect = w2 / h2
      // Pull back a little on portrait screens so the whole form fits.
      this.camera.position.set(0, 2.6, w2 / h2 < 0.8 ? 12 : 8.6)
      this.camera.lookAt(0, 0, 0)
      this.camera.updateProjectionMatrix()
      this.renderer.setSize(w2, h2)
    }
    window.addEventListener('resize', this.onResize)
    this.onResize()

    this.tick = this.tick.bind(this)
    this.raf = requestAnimationFrame(this.tick)
  }

  /** Read the scroll position each frame (no scroll listener / React state = no jank). */
  readScroll() {
    const max = document.documentElement.scrollHeight - window.innerHeight
    const f = max > 0 ? window.scrollY / max : 0
    this.target = scrollToProgress(f)
  }

  tick() {
    this.raf = requestAnimationFrame(this.tick)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    this.time += dt * (this.reducedMotion ? 0.4 : 1)
    this.readScroll()
    // Smoothly follow the scroll so fast wheel flicks still morph fluidly.
    this.progress += (this.target - this.progress) * (1 - Math.exp(-dt * 7))
    if (Math.abs(this.target - this.progress) < 0.0005) this.progress = this.target

    const u = this.mat.uniforms
    u.uProgress.value = this.progress
    u.uTime.value = this.time

    // Background tint + glow colour follow the current form.
    const p = this.progress
    const i = Math.min(1, Math.floor(p))
    const f = p - i
    const a = SHAPE_TINTS[i]
    const b = SHAPE_TINTS[Math.min(2, i + 1)]
    this.colA.set(a.clear).lerp(this.colB.set(b.clear), f)
    this.renderer.setClearColor(this.colA, 1)
    this.colA.set(a.glow).lerp(this.colB.set(b.glow), f)
    this.glow.material.color.copy(this.colA)
    const mid = Math.sin(Math.PI * f)
    this.glow.material.opacity = 0.55 - mid * 0.3
    this.glow.scale.setScalar(4.5 + (p > 1.5 ? (p - 1.5) * 2 : 0))

    this.stars.rotation.y = this.time * 0.006
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    window.removeEventListener('resize', this.onResize)
    this.geo.dispose()
    this.mat.dispose()
    this.starGeo.dispose()
    this.starMat.dispose()
    this.glow.material.dispose()
    this.glowTex.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
