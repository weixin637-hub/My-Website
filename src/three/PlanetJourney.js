import * as THREE from 'three'
import { makeBubbleTexture, makeFlareTexture, makeGlowTexture, makeNebulaTexture } from './textures'
import {
  GLOBE_THEMES,
  bubbleFragment,
  bubbleVertex,
  globeFragment,
  globeVertex,
  glitterFragment,
  glitterVertex,
} from './globeShaders'

const SPACING = 19
const BUBBLE_RADIUS = 8.6
const FAR_DIST = 27
/**
 * Roadmap scene: a journey along a path of animated, glittering globes.
 *
 * Each globe tumbles and morphs on its own inside a see-through "universe
 * bubble" of nebula and stars.
 *
 * Interaction
 *  - Scroll wheel / trackpad / pinch: zoom out past the bubble and back in.
 *  - Click-and-drag (or swipe) left/right, or the page's arrow buttons / keys: travel between planets.
 *  - Click a globe: open its details.
 */
export class PlanetJourney {
  constructor(container, labelLayer, { onActiveChange, onSelect, reducedMotion = false } = {}) {
    this.container = container
    this.labelLayer = labelLayer
    this.onActiveChange = onActiveChange
    this.onSelect = onSelect
    this.reducedMotion = reducedMotion
    this.stages = []
    this.planets = []
    this.p = 0
    this.targetP = 0
    this.active = -1
    this.time = 0
    this.zoom = 0 // 0 = close to the globe, 1 = zoomed out past the bubble
    this.zoomTarget = 0
    this.clock = new THREE.Clock()
    this.tmp = new THREE.Vector3()
    this.disposables = []
    this.mobile = container.clientWidth < 768

    const w = container.clientWidth
    const h = container.clientHeight
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.setSize(w, h)
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    const el = this.renderer.domElement
    el.style.touchAction = 'none'
    el.style.cursor = 'grab'
    el.setAttribute('aria-hidden', 'true')
    container.appendChild(el)

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 600)
    this.scene.add(new THREE.AmbientLight('#b9a1ff', 0.4))
    const sun = new THREE.DirectionalLight('#fff3e0', 2.2)
    sun.position.set(-6, 4, 8)
    this.scene.add(sun)

    this.world = new THREE.Group()
    this.scene.add(this.world)
    this.glowTex = makeGlowTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0.25)', 256)
    this.flareTex = makeFlareTexture()

    this.bindInput()
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)

    this.tick = this.tick.bind(this)
    this.raf = requestAnimationFrame(this.tick)
  }

  closeDist() {
    return this.container.clientWidth >= 1024 ? 5.6 : 7.6
  }

  // ---------- scene building ----------

  setStages(stages) {
    this.clearWorld()
    this.stages = stages
    const n = stages.length
    if (!n) return

    this.points = stages.map(
      (_, i) => new THREE.Vector3(i * SPACING, Math.sin(i * 1.3) * 1.2, -Math.cos(i * 0.9) * 2 + 2),
    )
    this.curve = n > 1 ? new THREE.CatmullRomCurve3(this.points, false, 'catmullrom', 0.4) : null

    this.buildSpace(n)
    this.buildPath()
    stages.forEach((stage, i) => this.buildGlobe(stage, i))

    this.targetP = THREE.MathUtils.clamp(this.targetP, 0, n - 1)
    this.p = THREE.MathUtils.clamp(this.p, 0, n - 1)
    this.active = -1
  }

  track(obj) {
    this.disposables.push(obj)
    return obj
  }

  clearWorld() {
    this.disposables.forEach((d) => d.dispose())
    this.disposables = []
    this.world.clear()
    this.planets.forEach((p) => p.label.remove())
    this.planets = []
  }

  /** Distant starfield, bright flared stars and soft nebula clouds. */
  buildSpace(n) {
    const span = (n - 1) * SPACING
    const count = this.mobile ? 2500 : 5000
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      pos[i * 3] = -70 + Math.random() * (span + 140)
      pos[i * 3 + 1] = (Math.random() - 0.5) * 110
      pos[i * 3 + 2] = -25 - Math.random() * 110
      c.setHSL(0.55 + Math.random() * 0.3, 0.6, 0.72 + Math.random() * 0.28)
      col.set([c.r, c.g, c.b], i * 3)
    }
    const geo = this.track(new THREE.BufferGeometry())
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const mat = this.track(
      new THREE.PointsMaterial({
        size: 0.35,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        map: this.glowTex,
      }),
    )
    this.world.add(new THREE.Points(geo, mat))

    const flareMat = this.track(
      new THREE.SpriteMaterial({ map: this.flareTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    )
    this.flares = []
    const flareCount = Math.round((span + 80) / 3)
    for (let i = 0; i < flareCount; i++) {
      const s = new THREE.Sprite(flareMat)
      s.position.set(-40 + Math.random() * (span + 80), (Math.random() - 0.5) * 40, -14 - Math.random() * 40)
      const size = 0.6 + Math.random() * 1.6
      s.scale.setScalar(size)
      s.userData = { size, phase: Math.random() * Math.PI * 2, speed: 0.6 + Math.random() * 1.4 }
      this.world.add(s)
      this.flares.push(s)
    }

    const palettes = [
      ['#2b59ff', '#7a3cff', '#1fb6ff'],
      ['#ff4fa3', '#7a3cff', '#ff9a5a'],
      ['#22d3ee', '#3b82f6', '#a855f7'],
    ]
    const clouds = Math.max(3, Math.round(n * 1.4))
    for (let i = 0; i < clouds; i++) {
      const tex = this.track(makeNebulaTexture(palettes[i % palettes.length], i + 3))
      const m = this.track(
        new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }),
      )
      const cloud = new THREE.Sprite(m)
      cloud.position.set(
        -15 + (i / Math.max(1, clouds - 1)) * (span + 30) + (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 24,
        -60 - Math.random() * 30,
      )
      cloud.scale.setScalar(45 + Math.random() * 35)
      this.world.add(cloud)
    }
  }

  buildPath() {
    if (!this.curve) return
    const n = this.stages.length
    const firstFuture = this.stages.findIndex((s) => s.status === 'future')
    // Solid path through the past/present, dashed into future goals (R-9).
    const splitT = firstFuture <= 0 ? (firstFuture === 0 ? 0 : 1) : (firstFuture - 1) / (n - 1)

    const segment = (t0, t1, dashed) => {
      if (t1 - t0 <= 0.0001) return
      const pts = []
      const steps = Math.max(2, Math.round((t1 - t0) * 300))
      for (let i = 0; i <= steps; i++) pts.push(this.curve.getPoint(t0 + ((t1 - t0) * i) / steps))
      const geo = this.track(new THREE.BufferGeometry().setFromPoints(pts))
      const mat = this.track(
        dashed
          ? new THREE.LineDashedMaterial({ color: '#9fd8ff', dashSize: 0.5, gapSize: 0.4, transparent: true, opacity: 0.45 })
          : new THREE.LineBasicMaterial({ color: '#b8e6ff', transparent: true, opacity: 0.5 }),
      )
      const line = new THREE.Line(geo, mat)
      if (dashed) line.computeLineDistances()
      this.world.add(line)
    }
    segment(0, splitT, false)
    segment(splitT, 1, true)
  }

  buildGlobe(stage, i) {
    const theme = GLOBE_THEMES[i % GLOBE_THEMES.length]
    const radius = 1.25 + ((i * 37) % 5) * 0.1
    const isFuture = stage.status === 'future'
    const opacity = isFuture ? 0.6 : 1

    const group = new THREE.Group()
    group.position.copy(this.points[i])
    this.world.add(group)

    // ---- Universe bubble around the globe ----
    const bubbleTex = this.track(makeBubbleTexture([theme.deep, theme.mid, theme.hot, '#7a3cff'], i + 11))
    const bubble = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(BUBBLE_RADIUS, 64, 40)),
      this.track(
        new THREE.ShaderMaterial({
          vertexShader: bubbleVertex,
          fragmentShader: bubbleFragment,
          uniforms: {
            uMap: { value: bubbleTex },
            uRim: { value: new THREE.Color(theme.mid) },
            uOpacity: { value: isFuture ? 0.45 : 0.6 },
            uOffset: { value: 0 },
          },
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    )
    bubble.rotation.set(0.4, i, 0.15)
    group.add(bubble)

    // Stars floating inside the bubble (random points in a spherical shell).
    const starCount = this.mobile ? 350 : 700
    const sPos = new Float32Array(starCount * 3)
    const v = new THREE.Vector3()
    for (let k = 0; k < starCount; k++) {
      v.randomDirection().multiplyScalar(BUBBLE_RADIUS * (0.3 + Math.random() * 0.65))
      sPos.set([v.x, v.y, v.z], k * 3)
    }
    const sGeo = this.track(new THREE.BufferGeometry())
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3))
    const innerStars = new THREE.Points(
      sGeo,
      this.track(
        new THREE.PointsMaterial({
          size: 0.16,
          map: this.glowTex,
          color: '#e6f4ff',
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    )
    bubble.add(innerStars)

    // ---- The globe itself (tumbles on its own) ----
    const spin = new THREE.Group()
    spin.rotation.set(0.3 + i * 0.7, i * 1.1, 0.2)
    group.add(spin)

    // Uniforms shared by the surface and its glitter so they move together.
    const shared = {
      uTime: { value: 0 },
      uRadius: { value: radius },
      uAmp: { value: radius * 0.14 },
      uFreq: { value: 0.95 },
      uSeed: { value: i + 1 },
    }

    const detail = this.mobile ? 28 : 44
    const mat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: globeVertex,
        fragmentShader: globeFragment,
        uniforms: {
          ...shared,
          uOpacity: { value: opacity },
          uDeep: { value: new THREE.Color(theme.deep) },
          uMid: { value: new THREE.Color(theme.mid) },
          uHot: { value: new THREE.Color(theme.hot) },
        },
        transparent: isFuture,
      }),
    )
    const mesh = new THREE.Mesh(this.track(new THREE.IcosahedronGeometry(radius, detail)), mat)
    mesh.userData.index = i
    spin.add(mesh)

    const gCount = this.mobile ? 1500 : 3000
    const gPos = new Float32Array(gCount * 3)
    const gRand = new Float32Array(gCount)
    for (let k = 0; k < gCount; k++) {
      v.randomDirection()
      gPos.set([v.x, v.y, v.z], k * 3)
      gRand[k] = Math.random()
    }
    const gGeo = this.track(new THREE.BufferGeometry())
    gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3))
    gGeo.setAttribute('aRand', new THREE.BufferAttribute(gRand, 1))
    const glitter = new THREE.Points(
      gGeo,
      this.track(
        new THREE.ShaderMaterial({
          vertexShader: glitterVertex,
          fragmentShader: glitterFragment,
          uniforms: {
            ...shared,
            uSize: { value: 24 * this.renderer.getPixelRatio() },
            uTint: { value: new THREE.Color('#e9f6ff') },
            uOpacity: { value: isFuture ? 0.5 : 0.75 },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      ),
    )
    glitter.frustumCulled = false
    spin.add(glitter)

    const glow = new THREE.Sprite(
      this.track(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: theme.mid,
          transparent: true,
          opacity: 0.4,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    )
    glow.scale.setScalar(radius * 4.4)
    group.add(glow)

    let ring = null
    if (stage.status === 'current') {
      ring = new THREE.Mesh(
        this.track(new THREE.RingGeometry(radius * 1.55, radius * 2.2, 128)),
        this.track(
          new THREE.MeshBasicMaterial({
            color: '#bfe9ff',
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.4,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        ),
      )
      ring.rotation.x = Math.PI / 2.3
      ring.rotation.y = 0.25
      group.add(ring)
    }

    if (isFuture) {
      // Dashed orbit marks a goal that hasn't been reached yet (R-9).
      const orbitPts = []
      for (let k = 0; k <= 128; k++) {
        const a = (k / 128) * Math.PI * 2
        orbitPts.push(new THREE.Vector3(Math.cos(a) * radius * 2, 0, Math.sin(a) * radius * 2))
      }
      const orbit = new THREE.Line(
        this.track(new THREE.BufferGeometry().setFromPoints(orbitPts)),
        this.track(new THREE.LineDashedMaterial({ color: '#bfe9ff', dashSize: 0.18, gapSize: 0.14, transparent: true, opacity: 0.6 })),
      )
      orbit.computeLineDistances()
      orbit.rotation.x = 0.35
      group.add(orbit)
    }

    // HTML label (keyboard accessible)
    const label = document.createElement('button')
    label.type = 'button'
    label.className = 'scene-label planet-label'
    label.setAttribute('aria-label', `${stage.label}: ${stage.school}. Open details`)
    const title = document.createElement('span')
    title.className = 'planet-label-title'
    title.textContent = stage.label
    const sub = document.createElement('span')
    sub.className = 'planet-label-sub'
    sub.textContent = stage.school
    label.append(title, sub)
    label.addEventListener('click', () => {
      this.goTo(i)
      this.onSelect?.(i)
    })
    this.labelLayer.appendChild(label)

    this.planets.push({ group, spin, mesh, bubble, glow, ring, label, radius, isFuture, uniforms: shared })
  }

  // ---------- input: scroll / pinch to zoom, drag to travel ----------

  bindInput() {
    const el = this.renderer.domElement
    this.drag = null
    this.touches = new Map()
    this.pinch = null

    this.onWheel = (e) => {
      if (!this.stages.length) return
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1
      // Scroll down = zoom out, scroll up = zoom in. Ctrl+wheel is a trackpad pinch.
      const speed = e.ctrlKey ? 0.006 : 0.0012
      this.zoomBy(e.deltaY * unit * speed)
    }

    this.onDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      if (e.pointerType === 'touch') {
        this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (this.touches.size === 2) {
          // Second finger: switch from travelling to pinch-zooming.
          const [a, b] = [...this.touches.values()]
          this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) }
          if (this.drag) this.targetP = this.clampP(Math.round(this.drag.startP))
          this.drag = null
          return
        }
      }
      this.drag = { x: e.clientX, y: e.clientY, startP: this.targetP, moved: 0, lastX: e.clientX, lastT: performance.now(), v: 0 }
      el.style.cursor = 'grabbing'
    }
    this.onMove = (e) => {
      if (this.touches.has(e.pointerId)) {
        this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (this.pinch && this.touches.size >= 2) {
          const [a, b] = [...this.touches.values()]
          const d = Math.hypot(a.x - b.x, a.y - b.y)
          // Fingers apart = zoom in, together = zoom out.
          this.zoomBy((this.pinch.d - d) * 0.004)
          this.pinch.d = d
          return
        }
      }
      if (!this.drag) {
        if (e.pointerType === 'mouse' && e.target === el) el.style.cursor = this.pick(e) != null ? 'pointer' : 'grab'
        return
      }
      const d = this.drag
      const dx = e.clientX - d.x
      d.moved = Math.max(d.moved, Math.hypot(dx, e.clientY - d.y))
      const now = performance.now()
      d.v = (e.clientX - d.lastX) / Math.max(1, now - d.lastT)
      d.lastX = e.clientX
      d.lastT = now
      // Dragging ~45% of the width moves one planet.
      const perPlanet = Math.max(220, this.container.clientWidth * 0.45)
      this.targetP = this.clampP(d.startP - dx / perPlanet)
    }
    this.onUp = (e) => {
      if (this.touches.delete(e.pointerId) && this.pinch) {
        if (this.touches.size < 2) this.pinch = null
        return
      }
      const d = this.drag
      this.drag = null
      el.style.cursor = 'grab'
      if (!d) return
      if (d.moved < 6) {
        const hit = this.pick(e)
        if (hit != null) {
          this.goTo(hit)
          this.onSelect?.(hit)
        }
        return
      }
      // Flick carries momentum to the next planet; otherwise snap to the nearest.
      const recent = performance.now() - d.lastT < 80
      const fling = recent ? THREE.MathUtils.clamp(-d.v * 0.9, -1, 1) : 0
      this.targetP = this.clampP(Math.round(this.targetP + fling))
    }

    el.addEventListener('wheel', this.onWheel, { passive: false })
    el.addEventListener('pointerdown', this.onDown)
    window.addEventListener('pointermove', this.onMove)
    window.addEventListener('pointerup', this.onUp)
    window.addEventListener('pointercancel', this.onUp)
  }

  clampP(v) {
    return THREE.MathUtils.clamp(v, 0, Math.max(0, this.stages.length - 1))
  }

  /** Positive = zoom out, negative = zoom in (fraction of the full range). */
  zoomBy(amount) {
    this.zoomTarget = THREE.MathUtils.clamp(this.zoomTarget + amount, 0, 1)
  }

  goTo(i) {
    this.targetP = this.clampP(i)
  }

  pick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    const ray = new THREE.Raycaster()
    ray.setFromCamera(ndc, this.camera)
    const hit = ray.intersectObjects(
      this.planets.map((p) => p.mesh),
      false,
    )[0]
    return hit ? hit.object.userData.index : null
  }

  // ---------- frame ----------

  pointAt(p) {
    const n = this.stages.length
    if (n <= 1 || !this.curve) return this.points?.[0]?.clone() || new THREE.Vector3()
    return this.curve.getPoint(p / (n - 1))
  }

  /** Camera distance from the current zoom level (eased so it feels like a dolly). */
  zoomDist() {
    const close = this.closeDist()
    const z = this.zoom * this.zoom * (3 - 2 * this.zoom)
    return close + (FAR_DIST - close) * z
  }

  resize() {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    if (!w || !h) return
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
  }

  tick() {
    this.raf = requestAnimationFrame(this.tick)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    // The globes' slow tumble/morph always runs; camera easing and sway are
    // skipped when the visitor asks for reduced motion.
    this.time += dt
    this.zoom = this.reducedMotion ? this.zoomTarget : this.zoom + (this.zoomTarget - this.zoom) * (1 - Math.exp(-dt * 6))
    const t = this.time
    const n = this.stages.length

    if (n) {
      this.p = this.reducedMotion ? this.targetP : this.p + (this.targetP - this.p) * (1 - Math.exp(-dt * 4.5))
      if (Math.abs(this.p - this.targetP) < 0.0005) this.p = this.targetP

      const idx = Math.round(this.p)
      if (idx !== this.active) {
        this.active = idx
        this.onActiveChange?.(idx)
      }

      // Camera rig: globe sits right-of-centre on wide screens (detail panel on the left),
      // upper-centre on narrow screens (panel at the bottom).
      const wide = this.container.clientWidth >= 1024
      const dist = this.zoomDist()
      const focus = this.pointAt(this.p)
      const look = focus.clone().add(new THREE.Vector3(wide ? -0.29 * dist : 0, wide ? 0 : -0.13 * dist, 0))
      const sway = this.reducedMotion ? 0 : Math.sin(t * 0.21) * 0.06 * dist
      this.camera.position.set(look.x + sway, look.y + dist * 0.12, look.z + dist)
      this.camera.lookAt(look)

      for (const f of this.flares) {
        const { size, phase, speed } = f.userData
        f.scale.setScalar(size * (0.75 + 0.25 * Math.sin(t * speed + phase)))
      }

      const w = this.container.clientWidth
      const h = this.container.clientHeight
      const zoomedOut = (dist - this.closeDist()) / (FAR_DIST - this.closeDist())
      this.planets.forEach((pl, i) => {
        pl.uniforms.uTime.value = t
        // Multi-axis tumble, like the reference animation (gentler with reduced motion).
        const k = this.reducedMotion ? 0.5 : 1
        pl.spin.rotation.x += dt * (0.09 + i * 0.01) * k
        pl.spin.rotation.y += dt * 0.16 * k
        pl.spin.rotation.z += dt * 0.05 * k
        pl.bubble.rotation.y += dt * 0.02 * k
        if (pl.ring) pl.ring.rotation.z += dt * 0.15 * k
        const near = Math.abs(i - this.p)
        if (pl.ring) pl.ring.material.opacity = 0.32 + Math.sin(t * 2) * 0.1
        pl.glow.material.opacity = (pl.isFuture ? 0.22 : 0.32) + Math.max(0, 1 - near) * 0.22

        // Project label above the globe; flip it below if it would leave the top edge.
        const offset = pl.radius * 1.2 + 0.5
        pl.group.getWorldPosition(this.tmp)
        this.tmp.y += offset
        this.tmp.project(this.camera)
        let below = false
        if ((-this.tmp.y * 0.5 + 0.5) * h < 80) {
          pl.group.getWorldPosition(this.tmp)
          this.tmp.y -= offset
          this.tmp.project(this.camera)
          below = true
        }
        const visible = this.tmp.z < 1 && Math.abs(this.tmp.x) < 1.3 && Math.abs(this.tmp.y) < 1.3
        const x = (this.tmp.x * 0.5 + 0.5) * w
        const y = (-this.tmp.y * 0.5 + 0.5) * h
        const reach = 1.4 - zoomedOut * 0.6
        const opacity = visible ? THREE.MathUtils.clamp(1.5 - near * reach, 0, 1) : 0
        pl.label.style.transform = `translate(${x}px, ${y}px) translate(-50%, ${below ? '0%' : '-100%'})`
        pl.label.style.opacity = String(opacity)
        pl.label.style.pointerEvents = opacity > 0.15 ? 'auto' : 'none'
        pl.label.classList.toggle('is-active', i === idx)
      })
    }

    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.resizeObserver.disconnect()
    const el = this.renderer.domElement
    el.removeEventListener('wheel', this.onWheel)
    el.removeEventListener('pointerdown', this.onDown)
    window.removeEventListener('pointermove', this.onMove)
    window.removeEventListener('pointerup', this.onUp)
    window.removeEventListener('pointercancel', this.onUp)
    this.clearWorld()
    this.glowTex.dispose()
    this.flareTex.dispose()
    this.renderer.dispose()
    el.remove()
  }
}
