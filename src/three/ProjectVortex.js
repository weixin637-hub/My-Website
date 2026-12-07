import * as THREE from 'three'
import { OrbitNodeScene } from './OrbitNodeScene'

/*
 * Projects page scene (inspired by the reference video): an hourglass of
 * glowing, twisted light strands with streaks of light flowing along them,
 * and a rotating, softly breathing orange core sphere at the waist. Each
 * project is a glowing node *inside* the orange ball.
 *
 * Drag to orbit, scroll/pinch to zoom (towards the cursor), right-drag to pan,
 * click a node (or its label) to fly to it and open the project.
 */

const WAIST = 2.7 // hourglass waist radius
const HALF_H = 10 // hourglass half height
const FLARE = 3.2 // how quickly the hourglass widens
const CORE_R = 2.2 // orange ball radius

const HOME_CAMERA = new THREE.Vector3(0, 1.6, 16)
const INTRO_CAMERA = new THREE.Vector3(0.6, 0.8, 4.2)
const NODE_COLORS = ['#bff4ff', '#ffffff', '#ffd6f5', '#d4ffd0', '#fff1b8']

const strandVertex = /* glsl */ `
uniform float uTime;
attribute float aT;
attribute float aPhase;
attribute vec3 aColor;
varying float vT;
varying float vPhase;
varying vec3 vColor;
varying float vFade;
void main() {
  vT = aT;
  vPhase = aPhase;
  vColor = aColor;
  float y = abs(position.y) / ${HALF_H.toFixed(1)};
  // Fade out at the open ends, brighten towards the waist.
  vFade = (1.0 - smoothstep(0.7, 1.0, y)) * (0.55 + 0.45 * (1.0 - y));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const strandFragment = /* glsl */ `
uniform float uTime;
uniform float uFlow;
varying float vT;
varying float vPhase;
varying vec3 vColor;
varying float vFade;
void main() {
  // Streaks of light travelling along each strand.
  float streak = pow(fract(vT * 3.0 - uTime * uFlow + vPhase), 14.0);
  float a = (0.16 + streak * 0.95) * vFade;
  gl_FragColor = vec4(vColor * a, 1.0);
}
`

const pointVertex = /* glsl */ `
uniform float uSize;
uniform float uTime;
attribute float aRand;
varying float vTw;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  vTw = 0.55 + 0.45 * sin(uTime * (1.2 + aRand * 2.5) + aRand * 30.0);
  gl_PointSize = uSize * (0.5 + aRand) / -mv.z;
}
`
const pointFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vTw;
void main() {
  float d = distance(gl_PointCoord, vec2(0.5));
  float a = pow(1.0 - clamp(d * 2.0, 0.0, 1.0), 2.2);
  gl_FragColor = vec4(uColor * a * vTw * uOpacity, 1.0);
}
`

const rimVertex = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`
const rimFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength;
varying vec3 vN;
varying vec3 vV;
void main() {
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
  gl_FragColor = vec4(uColor * f * uStrength, 1.0);
}
`

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5

function fibonacciSphere(n, radius, jitter = 0) {
  const pts = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < n; i++) {
    const y = n === 1 ? 0 : 1 - (i / (n - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const th = golden * i
    const s = radius * (1 + (Math.random() - 0.5) * jitter)
    pts.push(new THREE.Vector3(Math.cos(th) * r * s, y * s, Math.sin(th) * r * s))
  }
  return pts
}

export class ProjectVortex extends OrbitNodeScene {
  constructor(container, labelLayer, { onSelect, reducedMotion = false } = {}) {
    super(container, labelLayer, {
      onSelect,
      reducedMotion,
      // antialias is deliberately off: MSAA on ~50k additive line segments was ~50x slower
      // on integrated GPUs (117 ms vs 2 ms per frame measured on Intel UHD), and the
      // thin glowing strands look the same without it.
      antialias: false,
      clearColor: '#040302',
      homeCamera: HOME_CAMERA,
      introCamera: INTRO_CAMERA,
      introDuration: 3.2,
      maxDistance: 34,
      minPolarAngle: 0.08,
      maxPolarAngle: Math.PI - 0.08,
      reducedMotionSpeed: 0.4,
      glowColors: ['rgba(255,255,255,1)', 'rgba(255,220,180,0.45)'],
      node: {
        scale: 0.7,
        twinkleSpeed: 2.2,
        twinkleInReducedMotion: true,
        hoverScale: 1.4,
        depthTest: false, // nodes sit inside the glowing ball and must stay visible
        focusDistance: 2.6,
        className: 'scene-label galaxy-label vortex-label',
      },
      label: { fadeRange: 22, minOpacity: 0.45 },
    })
    this.pulseStart = -10

    this.buildStrands(this.mobile ? 520 : 1100, 48)
    this.buildCore(this.mobile ? 1800 : 3200)
    this.buildDust(this.mobile ? 700 : 1400)

    // Intro: start deep among the strands, then pull out to reveal the hourglass.
    if (!reducedMotion) this.pulseStart = 0.4
    this.start()
  }

  /** Twisted hourglass of light strands (two opposite twists cross into a lattice). */
  buildStrands(count, segs) {
    const verts = count * segs * 2
    const pos = new Float32Array(verts * 3)
    const tAttr = new Float32Array(verts)
    const phase = new Float32Array(verts)
    const col = new Float32Array(verts * 3)
    const palette = [
      [new THREE.Color('#ffe2a0'), 0.55],
      [new THREE.Color('#fff4dc'), 0.25],
      [new THREE.Color('#c8ff9e'), 0.1],
      [new THREE.Color('#ff9fd0'), 0.1],
    ]
    const pickColor = () => {
      let r = Math.random()
      for (const [c, p] of palette) {
        if ((r -= p) <= 0) return c
      }
      return palette[0][0]
    }

    let v = 0
    const point = (s, f) => {
      const y = -HALF_H + f * HALF_H * 2
      const r = WAIST * Math.sqrt(1 + (y / FLARE) ** 2) * s.rScale
      const a = s.a0 + s.dir * s.twist * (y / HALF_H) + Math.sin(f * Math.PI * 2 + s.a0) * 0.04
      return [Math.cos(a) * r, y, Math.sin(a) * r]
    }
    for (let i = 0; i < count; i++) {
      const s = {
        a0: Math.random() * Math.PI * 2,
        dir: i % 2 ? 1 : -1,
        twist: 1.9 + Math.random() * 0.6,
        rScale: 1 + gauss() * 0.06,
      }
      const c = pickColor()
      const ph = Math.random()
      for (let k = 0; k < segs; k++) {
        const f0 = k / segs
        const f1 = (k + 1) / segs
        pos.set(point(s, f0), v * 3)
        pos.set(point(s, f1), (v + 1) * 3)
        tAttr[v] = f0
        tAttr[v + 1] = f1
        phase[v] = phase[v + 1] = ph
        col.set([c.r, c.g, c.b], v * 3)
        col.set([c.r, c.g, c.b], (v + 1) * 3)
        v += 2
      }
    }
    this.strandGeo = new THREE.BufferGeometry()
    this.strandGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.strandGeo.setAttribute('aT', new THREE.BufferAttribute(tAttr, 1))
    this.strandGeo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    this.strandGeo.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    this.strandMat = new THREE.ShaderMaterial({
      vertexShader: strandVertex,
      fragmentShader: strandFragment,
      uniforms: { uTime: { value: 0 }, uFlow: { value: 0.22 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.strands = new THREE.LineSegments(this.strandGeo, this.strandMat)
    this.scene.add(this.strands)
  }

  /** Rotating orange core: particle shell, lat/long lines, glowing rim and halo. */
  buildCore(count) {
    this.core = new THREE.Group()
    this.scene.add(this.core)

    const shell = fibonacciSphere(count, CORE_R, 0.03)
    const inner = Array.from({ length: Math.round(count * 0.18) }, () =>
      new THREE.Vector3().randomDirection().multiplyScalar(CORE_R * Math.cbrt(Math.random()) * 0.95),
    )
    const all = [...shell, ...inner]
    const pos = new Float32Array(all.length * 3)
    const rnd = new Float32Array(all.length)
    all.forEach((p, i) => {
      pos.set([p.x, p.y, p.z], i * 3)
      rnd[i] = Math.random()
    })
    this.coreGeo = new THREE.BufferGeometry()
    this.coreGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.coreGeo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1))
    this.coreBaseSize = 30 * this.pixelRatio
    this.coreMat = new THREE.ShaderMaterial({
      vertexShader: pointVertex,
      fragmentShader: pointFragment,
      uniforms: {
        uSize: { value: this.coreBaseSize },
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#ffa24a') },
        uOpacity: { value: 0.95 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.core.add(new THREE.Points(this.coreGeo, this.coreMat))

    // Latitude / longitude lines
    const lines = []
    const seg = 96
    for (let k = 1; k < 9; k++) {
      const phi = (k / 9) * Math.PI
      const y = Math.cos(phi) * CORE_R
      const r = Math.sin(phi) * CORE_R
      for (let s = 0; s < seg; s++) {
        const a0 = (s / seg) * Math.PI * 2
        const a1 = ((s + 1) / seg) * Math.PI * 2
        lines.push(Math.cos(a0) * r, y, Math.sin(a0) * r, Math.cos(a1) * r, y, Math.sin(a1) * r)
      }
    }
    for (let m = 0; m < 14; m++) {
      const th = (m / 14) * Math.PI * 2
      for (let s = 0; s < seg / 2; s++) {
        const p0 = (s / (seg / 2)) * Math.PI
        const p1 = ((s + 1) / (seg / 2)) * Math.PI
        lines.push(
          Math.sin(p0) * Math.cos(th) * CORE_R, Math.cos(p0) * CORE_R, Math.sin(p0) * Math.sin(th) * CORE_R,
          Math.sin(p1) * Math.cos(th) * CORE_R, Math.cos(p1) * CORE_R, Math.sin(p1) * Math.sin(th) * CORE_R,
        )
      }
    }
    this.gridGeo = new THREE.BufferGeometry()
    this.gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3))
    this.gridMat = new THREE.LineBasicMaterial({
      color: '#ff8a2a',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.core.add(new THREE.LineSegments(this.gridGeo, this.gridMat))

    // Fresnel rim gives the bright circular outline
    this.rimGeo = new THREE.SphereGeometry(CORE_R * 1.01, 64, 48)
    this.rimMat = new THREE.ShaderMaterial({
      vertexShader: rimVertex,
      fragmentShader: rimFragment,
      uniforms: { uColor: { value: new THREE.Color('#ff9a3c') }, uStrength: { value: 1.6 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
    })
    this.core.add(new THREE.Mesh(this.rimGeo, this.rimMat))

    // Warm halo + bright waist glow
    this.halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: '#ff8c2e',
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    this.halo.scale.setScalar(CORE_R * 4.2)
    this.scene.add(this.halo)

    this.core.add(this.nodeGroup)
  }

  /** Faint drifting dust for depth. */
  buildDust(count) {
    const pos = new Float32Array(count * 3)
    const rnd = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(12 + Math.random() * 45)
      pos.set([v.x, v.y, v.z], i * 3)
      rnd[i] = Math.random()
    }
    this.dustGeo = new THREE.BufferGeometry()
    this.dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.dustGeo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1))
    this.dustMat = new THREE.ShaderMaterial({
      vertexShader: pointVertex,
      fragmentShader: pointFragment,
      uniforms: {
        uSize: { value: 60 * this.pixelRatio },
        uTime: { value: 0 },
        uColor: { value: new THREE.Color('#ffe7c2') },
        uOpacity: { value: 0.5 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.dust = new THREE.Points(this.dustGeo, this.dustMat)
    this.scene.add(this.dust)
  }

  /**
   * One glowing node per project, spread evenly *inside* the orange ball.
   * @param {{ id: string, name: string }[]} projects
   */
  setProjects(projects) {
    const spots = fibonacciSphere(Math.max(projects.length, 1), CORE_R * 0.58, 0.25)
    this.setNodes(projects, (project, i, all) => ({
      id: project.id,
      position: all.length === 1 ? new THREE.Vector3() : spots[i],
      color: NODE_COLORS[i % NODE_COLORS.length],
      title: project.name,
      ariaLabel: `Open project: ${project.name}`,
    }))
  }

  /** Generic name used by OrbitSceneView. */
  setItems(projects) {
    this.setProjects(projects)
  }

  /** Opening a project makes the core pulse outward (as in the reference video). */
  onNodeOpened() {
    this.pulseStart = this.time
  }

  update(dt, t) {
    this.strandMat.uniforms.uTime.value = t
    this.coreMat.uniforms.uTime.value = t
    this.dustMat.uniforms.uTime.value = t

    // Slow spin of the hourglass; the core keeps turning (paused while a project is open).
    this.strands.rotation.y += dt * 0.06 * this.speed
    if (!this.paused) this.core.rotation.y += dt * 0.12 * this.speed

    // Breathing + pulse (as in the reference: pulse lasts 1.5 s after a click).
    const baseS = 1 + Math.sin(t * 1.6) * 0.05
    const age = t - this.pulseStart
    const pulse = age > 0 && age < 1.5 ? Math.sin(Math.PI * (age / 1.5)) : 0
    const s = baseS + pulse * 0.22
    this.core.scale.setScalar(s)
    this.coreMat.uniforms.uSize.value = this.coreBaseSize * (1 + pulse * 1.6)
    this.coreMat.uniforms.uOpacity.value = 0.95 - pulse * 0.25
    this.halo.scale.setScalar(CORE_R * 4.2 * s)
    this.halo.material.opacity = 0.42 + pulse * 0.3
  }

  disposeScene() {
    ;[this.strandGeo, this.coreGeo, this.gridGeo, this.rimGeo, this.dustGeo].forEach((g) => g.dispose())
    ;[this.strandMat, this.coreMat, this.gridMat, this.rimMat, this.dustMat, this.halo.material].forEach((m) => m.dispose())
  }
}
