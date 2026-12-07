import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { makeGlowTexture } from './textures'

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

export class ProjectVortex {
  constructor(container, labelLayer, { onSelect, reducedMotion = false } = {}) {
    this.container = container
    this.labelLayer = labelLayer
    this.onSelect = onSelect
    this.reducedMotion = reducedMotion
    this.speed = reducedMotion ? 0.4 : 1
    this.nodes = []
    this.paused = false
    this.flight = null
    this.time = 0
    this.pulseStart = -10
    this.clock = new THREE.Clock()
    this.tmp = new THREE.Vector3()

    const w = container.clientWidth
    const h = container.clientHeight
    const mobile = w < 768
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2)

    // antialias is deliberately off: MSAA on ~50k additive line segments was ~50x slower
    // on integrated GPUs (117 ms vs 2 ms per frame measured on Intel UHD), and the
    // thin glowing strands look the same without it.
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(this.pixelRatio)
    this.renderer.setSize(w, h)
    this.renderer.setClearColor('#040302', 1)
    container.appendChild(this.renderer.domElement)
    const el = this.renderer.domElement
    el.style.touchAction = 'none'
    el.style.cursor = 'grab'
    el.setAttribute('aria-hidden', 'true')

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(55, w / h, 0.05, 200)
    this.camera.position.copy(reducedMotion ? HOME_CAMERA : INTRO_CAMERA)

    this.controls = new OrbitControls(this.camera, el)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.06
    this.controls.minDistance = 1.2
    this.controls.maxDistance = 34
    this.controls.zoomToCursor = true
    this.controls.zoomSpeed = 0.9
    this.controls.rotateSpeed = 0.6
    this.controls.minPolarAngle = 0.08
    this.controls.maxPolarAngle = Math.PI - 0.08
    this.controls.addEventListener('start', () => {
      this.flight = null
    })

    this.glowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,220,180,0.45)')
    this.buildStrands(mobile ? 520 : 1100, 48)
    this.buildCore(mobile ? 1800 : 3200)
    this.buildDust(mobile ? 700 : 1400)

    this.raycaster = new THREE.Raycaster()
    this.pointer = new THREE.Vector2()
    this.downAt = null
    this.hovered = null
    this.onPointerDown = (e) => {
      this.downAt = { x: e.clientX, y: e.clientY }
    }
    this.onPointerUp = (e) => {
      if (!this.downAt) return
      const moved = Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y)
      this.downAt = null
      if (moved > 6) return
      const hit = this.pick(e)
      if (hit) this.select(hit.userData.project.id)
    }
    this.onPointerMove = (e) => {
      if (e.pointerType !== 'mouse') return
      const hit = this.pick(e)
      if (hit !== this.hovered) {
        this.hovered = hit
        el.style.cursor = hit ? 'pointer' : 'grab'
        this.nodes.forEach((n) => n.label.classList.toggle('is-hovered', n.sprite === hit))
      }
    }
    el.addEventListener('pointerdown', this.onPointerDown)
    el.addEventListener('pointerup', this.onPointerUp)
    el.addEventListener('pointermove', this.onPointerMove)

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)

    // Intro: start deep among the strands, then pull out to reveal the hourglass.
    if (!reducedMotion) {
      this.flyTo(new THREE.Vector3(0, 0, 0), HOME_CAMERA.clone(), 3.2)
      this.pulseStart = 0.4
    }

    this.tick = this.tick.bind(this)
    this.raf = requestAnimationFrame(this.tick)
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

    this.nodeGroup = new THREE.Group()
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

  /** One glowing node per project, spread evenly *inside* the orange ball. */
  setProjects(projects) {
    this.nodes.forEach((n) => {
      n.sprite.material.dispose()
      this.nodeGroup.remove(n.sprite)
      n.label.remove()
    })
    this.nodes = []
    const colors = ['#bff4ff', '#ffffff', '#ffd6f5', '#d4ffd0', '#fff1b8']
    const spots = fibonacciSphere(Math.max(projects.length, 1), CORE_R * 0.58, 0.25)

    projects.forEach((project, i) => {
      const color = new THREE.Color(colors[i % colors.length])
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color,
          transparent: true,
          depthWrite: false,
          depthTest: false,
          blending: THREE.AdditiveBlending,
        }),
      )
      sprite.position.copy(projects.length === 1 ? new THREE.Vector3() : spots[i])
      sprite.scale.setScalar(0.7)
      sprite.renderOrder = 2
      sprite.userData = { project, phase: Math.random() * Math.PI * 2 }
      this.nodeGroup.add(sprite)

      const label = document.createElement('button')
      label.type = 'button'
      label.className = 'scene-label galaxy-label vortex-label'
      label.setAttribute('aria-label', `Open project: ${project.name}`)
      const dot = document.createElement('span')
      dot.className = 'galaxy-label-dot'
      dot.style.background = `#${color.getHexString()}`
      const text = document.createElement('span')
      text.className = 'galaxy-label-text'
      const title = document.createElement('span')
      title.className = 'galaxy-label-title'
      title.textContent = project.name
      text.appendChild(title)
      label.append(dot, text)
      label.addEventListener('click', () => this.select(project.id))
      label.addEventListener('focus', () => this.focusNode(project.id, false))
      this.labelLayer.appendChild(label)

      this.nodes.push({ id: project.id, sprite, label })
    })
  }

  pick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hits = this.raycaster.intersectObjects(
      this.nodes.map((n) => n.sprite),
      false,
    )
    return hits[0]?.object || null
  }

  flyTo(target, camPos, duration = 1.4) {
    if (this.reducedMotion) {
      this.controls.target.copy(target)
      this.camera.position.copy(camPos)
      this.controls.update()
      return
    }
    this.flight = {
      t: 0,
      duration,
      fromTarget: this.controls.target.clone(),
      toTarget: target.clone(),
      fromCam: this.camera.position.clone(),
      toCam: camPos.clone(),
    }
  }

  focusNode(id, open = true) {
    const node = this.nodes.find((n) => n.id === id)
    if (!node) return
    const world = node.sprite.getWorldPosition(new THREE.Vector3())
    // Look at the node from just outside it, facing in from the camera's side.
    const dir = this.camera.position.clone().sub(this.controls.target).normalize()
    this.flyTo(world, world.clone().add(dir.multiplyScalar(2.6)), 1.3)
    if (open) {
      this.pulseStart = this.time
      this.onSelect?.(id)
    }
  }

  select(id) {
    this.focusNode(id, true)
  }

  resetView() {
    this.flyTo(new THREE.Vector3(0, 0, 0), HOME_CAMERA.clone(), 1.4)
  }

  zoom(factor) {
    const offset = this.camera.position.clone().sub(this.controls.target)
    const len = THREE.MathUtils.clamp(offset.length() * factor, this.controls.minDistance, this.controls.maxDistance)
    this.flyTo(this.controls.target.clone(), this.controls.target.clone().add(offset.setLength(len)), 0.5)
  }

  setPaused(p) {
    this.paused = p
  }

  resize() {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    if (!w || !h) return
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
  }

  updateLabels() {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    for (const n of this.nodes) {
      n.sprite.getWorldPosition(this.tmp)
      const dist = this.tmp.distanceTo(this.camera.position)
      this.tmp.project(this.camera)
      const visible = this.tmp.z < 1 && Math.abs(this.tmp.x) < 1.2 && Math.abs(this.tmp.y) < 1.2
      if (!visible) {
        n.label.style.opacity = '0'
        n.label.style.pointerEvents = 'none'
        continue
      }
      const x = (this.tmp.x * 0.5 + 0.5) * w
      const y = (-this.tmp.y * 0.5 + 0.5) * h
      const near = THREE.MathUtils.clamp(1 - (dist - 2) / 22, 0.45, 1)
      n.label.style.transform = `translate(${x}px, ${y}px) translate(-9px, -50%) scale(${0.85 + near * 0.2})`
      n.label.style.opacity = String(near)
      n.label.style.pointerEvents = 'auto'
    }
  }

  tick() {
    this.raf = requestAnimationFrame(this.tick)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    this.time += dt * this.speed
    const t = this.time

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

    if (this.flight) {
      const f = this.flight
      f.t += dt / f.duration
      const k = f.t >= 1 ? 1 : 1 - Math.pow(1 - f.t, 3)
      this.controls.target.lerpVectors(f.fromTarget, f.toTarget, k)
      this.camera.position.lerpVectors(f.fromCam, f.toCam, k)
      if (f.t >= 1) this.flight = null
    }

    for (const n of this.nodes) {
      const tw = 1 + Math.sin(t * 2.2 + n.sprite.userData.phase) * 0.12
      n.sprite.scale.setScalar(0.7 * tw * (n.sprite === this.hovered ? 1.4 : 1))
    }

    this.controls.update()
    this.renderer.render(this.scene, this.camera)
    this.updateLabels()
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.resizeObserver.disconnect()
    const el = this.renderer.domElement
    el.removeEventListener('pointerdown', this.onPointerDown)
    el.removeEventListener('pointerup', this.onPointerUp)
    el.removeEventListener('pointermove', this.onPointerMove)
    this.controls.dispose()
    this.nodes.forEach((n) => {
      n.sprite.material.dispose()
      n.label.remove()
    })
    ;[this.strandGeo, this.coreGeo, this.gridGeo, this.rimGeo, this.dustGeo].forEach((g) => g.dispose())
    ;[this.strandMat, this.coreMat, this.gridMat, this.rimMat, this.dustMat, this.halo.material].forEach((m) => m.dispose())
    this.glowTex.dispose()
    this.renderer.dispose()
    el.remove()
  }
}
