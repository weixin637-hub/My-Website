import * as THREE from 'three'
import { makeGlowTexture } from './textures'
import { CROWN, growTree, WORMHOLE } from './worldTree/treeShape'
import { goalTexture, planetTexture, starTexture } from './worldTree/pictures'
import {
  diskFragment,
  diskVertex,
  holeFragment,
  holeVertex,
  LENS_REACH,
  lensFragment,
  sparkFragment,
  sparkVertex,
  treeFragment,
  treeVertex,
} from './worldTree/shaders'
import { pulseAtTips, wind } from './worldTree/wind'

/*
 * The cover page's scene: a giant world tree (Yggdrasil) carrying Wei Xin's life.
 *   stars on the crown    certificates
 *   lights on the roots   skills
 *   planets round it      life stages (goals are dotted outlines)
 *   the wormhole behind   projects; it's wider than the crown, so it shows all round
 *
 * Choosing projects flies into the wormhole (see dive()); everything else just opens.
 *
 * The words are HTML on top (WorldTreeMap.jsx). The scene moves the ones that follow
 * something drawn, through `overlay`.
 */

/** @typedef {'stages' | 'certs' | 'projects' | 'skills'} Group */
/** Where it is being pointed at: one star, light or planet, or (index null) a whole group by its label. @typedef {{ group: Group, index: number | null }} Focus */

/** The tree's colours. */
const COLORS = { uMain: '#f59a1c', uSecond: '#ffe02e', uHot: '#fff58a', uBark: '#080402' }
/** The glow round whatever is pointed at. @type {Record<Group, string>} */
const GLOW = { certs: '#8fb4ff', skills: '#ffb03a', projects: '#ffc46b', stages: '#ffcf7a' }

/** Seconds to fly into the wormhole. */
const DIVE = 1.35
/** Seconds for the tree to grow when the page opens. */
const INTRO = 2.4
/** `grow` once every twig is out and has cooled to its resting colour. */
const GROWN = 1.45

/** Milliseconds between drawings: 60 a second is smooth, and a 240 Hz screen would otherwise cost four times the work. */
const FRAME = 1000 / 60

const ORBIT_Y = 0.16
const ORBIT_TURN = 80 // seconds for one trip round the tree
const FOV = 28
const TILT = 0.2 // how far the camera looks down, in radians

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const smooth = (v) => v * v * (3 - 2 * v)

export class WorldTree {
  /** @param {HTMLElement} container @param {{ reducedMotion?: boolean, small?: boolean }} [opts] */
  constructor(container, { reducedMotion = false, small = false } = {}) {
    this.container = container
    this.reducedMotion = reducedMotion
    this.small = small
    this.speed = reducedMotion ? 0.35 : 1
    this.time = 0
    this.last = 0
    this.raf = 0
    this.running = false
    this.disposed = false
    this.grow = reducedMotion ? GROWN : 0
    /** @type {Focus | null} */
    this.focus = null
    /** The flight into the wormhole, once it has begun. @type {{ t: number, arrive: () => void } | null} */
    this.flight = null
    /** The tree and all it carries, 1 to 0: it clears as you fly past it. */
    this.fade = 1
    /** Stops the planets, so one that's pointed at is easy to click. */
    this.holdOrbit = false
    this.orbitAngle = 0
    /** Pointer position across the tree, -1..1, for a slight turn. */
    this.look = 0
    this.lastLook = 0
    /** Strength of the wind stirred up by the pointer, about 0..1; it dies down by itself. */
    this.gust = 0
    /** HTML that follows the drawing: filled in by WorldTreeMap.jsx. */
    this.overlay = { names: [], pin: null, labels: {} }
    /** Everything that can be pointed at, in pixels. */
    this.hits = []
    this.frame = this.frame.bind(this)

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.domElement.setAttribute('aria-hidden', 'true')
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60)
    this.home = new THREE.Vector3()
    this.target = new THREE.Vector3(0, 0.74, 0)
    this.world = new THREE.Group()
    this.scene.add(this.world)
    this.tmp = new THREE.Vector3()
    this.tmp2 = new THREE.Vector3()

    this.glowTexture = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.32)', 128)
    this.starTexture = starTexture()
    this.palette = Object.fromEntries(Object.entries(COLORS).map(([name, color]) => [name, { value: new THREE.Color(color) }]))
    this.shared = { uTime: { value: 0 }, uGrow: { value: this.grow }, uFade: { value: 1 }, uGust: { value: 0 } }
    /** Share of the way a glow moves toward its goal this frame. */
    this.ease = 1

    // A soft light behind the crown, so the dark limbs show against it.
    this.halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.glowTexture, color: COLORS.uMain, transparent: true, depthWrite: false, depthTest: false, opacity: 0 }),
    )
    this.halo.position.set(0, 1.15, -1.2)
    this.halo.scale.set(4.6, 4.2, 1)
    this.halo.renderOrder = -2
    this.world.add(this.halo)

    this.spot = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.glowTexture, transparent: true, depthWrite: false, depthTest: false, opacity: 0, blending: THREE.AdditiveBlending }),
    )
    this.spot.renderOrder = 1
    this.world.add(this.spot)

    this.buildWormhole()
    this.buildSparks()
  }

  // ---------------------------------------------------------------- building

  /**
   * (Re)build everything that depends on the site's content.
   * @param {{ stages: { status: string }[], certs: any[], projects: any[], skills: any[] }} content
   */
  setContent(content) {
    this.clearContent()
    this.content = content
    this.current = Math.max(0, content.stages.findIndex((s) => s.status === 'current'))
    const shape = growTree({ certs: content.certs.length, skills: content.skills.length, detail: this.small ? 7 : 8 })
    this.buildTree(shape)
    this.stars = shape.stars.map((p, i) => this.addLight(this.starTexture, '#ffffff', p, 0.1, i))
    // A touch of blue night round each star sets it off from the gold twigs.
    this.starGlows = shape.stars.map((p, i) => {
      const glow = this.addLight(this.glowTexture, '#1c3fd0', p, 0.15, i)
      glow.material.blending = THREE.NormalBlending
      glow.renderOrder = 2
      return glow
    })
    this.roots = shape.rootTips.map((p, i) => this.addLight(this.glowTexture, '#ffb45a', p, 0.15, i))
    this.rootCores = shape.rootTips.map((p, i) => this.addLight(this.glowTexture, '#fffbe8', p, 0.06, i))
    // Finished projects: bright lights riding the wormhole's rim.
    this.projectLights = content.projects.map((_, i) => {
      const light = this.addLight(this.starTexture, '#ffe9b8', [0, 0, 0], 0.32, i)
      light.material.depthTest = true // it passes behind the tree
      this.hole.add(light)
      return light
    })
    this.buildPlanets(content.stages)
    this.resize()
  }

  /** One small prism, drawn once per stick and stretched into place by the shader. */
  buildTree(shape) {
    const prism = new THREE.CylinderGeometry(1, 1, 1, this.small ? 5 : 6, 1, false).translate(0, 0.5, 0)
    const geo = new THREE.InstancedBufferGeometry()
    geo.index = prism.index
    geo.setAttribute('position', prism.attributes.position)
    geo.setAttribute('normal', prism.attributes.normal)
    geo.setAttribute('aStart', new THREE.InstancedBufferAttribute(shape.starts, 3))
    geo.setAttribute('aEnd', new THREE.InstancedBufferAttribute(shape.ends, 3))
    geo.setAttribute('aRadii', new THREE.InstancedBufferAttribute(shape.radii, 2))
    geo.setAttribute('aBirth', new THREE.InstancedBufferAttribute(shape.births, 2))
    geo.instanceCount = shape.count
    const material = new THREE.ShaderMaterial({
      vertexShader: treeVertex,
      fragmentShader: treeFragment,
      uniforms: { ...this.palette, ...this.shared },
      transparent: true,
      side: THREE.DoubleSide,
    })
    this.tree = new THREE.Mesh(geo, material)
    this.tree.frustumCulled = false
    this.world.add(this.tree)
  }

  /** A glowing sprite in the tree's own space. */
  addLight(map, color, [x, y, z], size, i) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map,
        color,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    sprite.position.set(x, y, z)
    sprite.scale.setScalar(0)
    sprite.userData = { size, phase: i * 2.4, rest: sprite.position.clone() }
    sprite.renderOrder = 3
    this.world.add(sprite)
    return sprite
  }

  buildPlanets(stages) {
    // Earth is where they are now; the other stages take the rest in turn.
    const others = /** @type {const} */ (['mercury', 'mars', 'neptune', 'saturn'])
    let other = 0
    this.planets = stages.map(({ status }) => {
      const now = status === 'current'
      const { texture, width, height } =
        status === 'future' ? goalTexture() : planetTexture(now ? 'earth' : others[other++ % others.length], now ? 88 : 60)
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }))
      sprite.userData = { size: now ? 0.29 : 0.175, width, height }
      sprite.renderOrder = 2
      this.world.add(sprite)
      return sprite
    })
    if (!stages.length) return

    const ring = new Float32Array(181 * 3)
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2
      ring.set([Math.cos(a), 0, Math.sin(a)], i * 3)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(ring, 3))
    this.orbitLines = [0, 1].map(() => {
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#f2bd5c', transparent: true, depthWrite: false }))
      line.position.y = ORBIT_Y
      line.frustumCulled = false
      this.world.add(line)
      return line
    })
  }

  buildWormhole() {
    const { x, y, z, r } = WORMHOLE
    this.hole = new THREE.Group()
    this.hole.position.set(x, y, z)
    // Not part of `world`: it's far away, so it turns on the spot with the tree but stays
    // where it is, and the stars bent round it stay still.
    this.scene.add(this.hole)
    const holeRadius = r * 0.17
    this.holeUniforms = { uTime: this.shared.uTime, uOpen: { value: 0 }, uGlow: { value: 1 } }

    // Behind everything: the stars, seen through gently bent space. (The page's own
    // stars make way for these; see lensCircle.)
    this.lensUniforms = { ...this.holeUniforms, uExtent: { value: LENS_REACH[1] }, uPixels: { value: 300 } }
    this.lens = new THREE.Mesh(
      new THREE.PlaneGeometry(r * 2 * LENS_REACH[1], r * 2 * LENS_REACH[1]),
      new THREE.ShaderMaterial({
        vertexShader: holeVertex,
        fragmentShader: lensFragment,
        uniforms: this.lensUniforms,
        transparent: true,
        depthWrite: false,
      }),
    )
    this.lens.position.set(x, y, z - 0.05)
    this.lens.renderOrder = -5
    this.scene.add(this.lens)

    this.core = new THREE.Mesh(
      new THREE.PlaneGeometry(r * 2, r * 2),
      new THREE.ShaderMaterial({
        vertexShader: holeVertex,
        fragmentShader: holeFragment,
        uniforms: { ...this.holeUniforms, uHole: { value: holeRadius / r } },
        transparent: true,
        depthWrite: false,
      }),
    )
    this.core.position.z = -0.03
    this.core.renderOrder = -4
    this.hole.add(this.core)

    // The disc: loose glowing specks, drifting slowly round and in.
    const count = this.small ? 14000 : 34000
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    for (const [name, most] of /** @type {[string, number][]} */ ([['aPhase', 1], ['aRand', 1], ['aAngle', Math.PI * 2]])) {
      geo.setAttribute(name, new THREE.BufferAttribute(Float32Array.from({ length: count }, () => Math.random() * most), 1))
    }
    this.diskSize = { value: 10 }
    this.disk = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: diskVertex,
        fragmentShader: diskFragment,
        uniforms: { ...this.holeUniforms, uRadius: { value: r }, uHole: { value: holeRadius * 1.02 }, uSize: this.diskSize },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    this.disk.frustumCulled = false
    this.disk.renderOrder = -3
    this.hole.add(this.disk)
  }

  /** Leaves drifting down out of the crown, and fireflies. */
  buildSparks() {
    const count = this.small ? 110 : 260
    const pos = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const r = Math.sqrt(Math.random()) * 1.35
      pos.set([Math.cos(a) * r, 0.9 + Math.random() * 1.2, Math.sin(a) * r * 0.8], i * 3)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('aRand', new THREE.BufferAttribute(Float32Array.from({ length: count }, Math.random), 1))
    this.sparkSize = { value: 30 }
    this.sparkFade = { value: 0 }
    this.sparks = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        vertexShader: sparkVertex,
        fragmentShader: sparkFragment,
        uniforms: { uTime: this.shared.uTime, uHot: this.palette.uHot, uSize: this.sparkSize, uFade: this.sparkFade },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    this.sparks.frustumCulled = false
    this.world.add(this.sparks)
  }

  // ---------------------------------------------------------------- layout

  resize() {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    if (!w || !h) return
    this.w = w
    this.h = h
    this.wide = w >= 1180 // as in cover.css: the tree stands beside the words, not under them
    const phone = w < 640
    const left = Math.max(24, (w - 1200) / 2 + 24) // the page's 1200 px column
    const span = w - left * 2

    /** Pixels per unit at the tree. */
    this.scale = this.wide ? Math.min(h / 3.84, span / 4.95) : Math.min(h / 3.84, w / 3.35)
    this.centerX = this.wide ? left + span * 0.705 + Math.min(110, (left - 24) * 0.3) : w * (phone ? 0.43 : 0.46)
    this.centerY = h * 0.535
    this.orbitRadii = this.wide ? [1.62, 1.9] : phone ? [1.3, 1.46] : [1.7, 1.95]
    this.orbitLines?.forEach((line, i) => line.scale.setScalar(this.orbitRadii[i]))

    this.distance = h / (2 * this.scale * Math.tan((FOV * Math.PI) / 360))
    this.home.set(0, this.target.y + Math.sin(TILT) * this.distance, Math.cos(TILT) * this.distance)
    this.camera.aspect = w / h
    const perUnit = this.scale * this.distance * this.renderer.getPixelRatio()
    this.diskSize.value = perUnit * 0.021
    this.sparkSize.value = perUnit * 0.03
    this.renderer.setSize(w, h)
    this.placeCamera()
    this.labelsPlaced = false
    this.draw()
  }

  /** The camera at rest, or part of the way (0..1) into the wormhole. @param {number} [part] */
  placeCamera(part = 0) {
    const { camera, w, h } = this
    const lookAt = this.target.clone()
    camera.position.copy(this.home)
    if (part > 0) {
      const mouth = this.hole.getWorldPosition(new THREE.Vector3())
      const turn = this.world.rotation.y
      const inFront = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(0.3).add(mouth)
      camera.position.lerp(inFront, part)
      lookAt.lerp(mouth, smooth(clamp01(part * 1.6)))
    }
    // Shifts the picture so the tree stands off-centre; undone as we fly in.
    const k = 1 - part
    camera.setViewOffset(w, h, (w / 2 - this.centerX) * k, (h / 2 - this.centerY) * k, w, h)
    camera.lookAt(lookAt)
    camera.updateMatrixWorld()
  }

  /** Fly into the wormhole. Resolves on arrival (at once with reduced motion). @returns {Promise<void>} */
  dive() {
    if (this.reducedMotion) return Promise.resolve()
    return new Promise((resolve) => {
      this.flight = { t: 0, arrive: resolve }
      // Never leave a visitor stuck if the browser stops drawing (e.g. a hidden tab).
      setTimeout(resolve, DIVE * 1000 + 900)
    })
  }

  // ---------------------------------------------------------------- frame

  /** @param {boolean} on */
  setRunning(on) {
    if (on === this.running || this.disposed) return
    this.running = on
    if (on) {
      this.last = performance.now()
      this.raf = requestAnimationFrame(this.frame)
    } else cancelAnimationFrame(this.raf)
  }

  frame(now) {
    if (this.running) this.raf = requestAnimationFrame(this.frame)
    if (now - this.last < FRAME - 4) return // a little early beats a whole screen refresh late
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000))
    this.last = now
    this.step(dt)
    this.draw()
  }

  step(dt) {
    this.time += dt * this.speed
    this.ease = 1 - Math.exp(-dt * 12)
    if (this.grow < GROWN) this.grow += (dt / INTRO) * (this.grow < 1.05 ? 1.1 : 0.5)
    if (this.flight) {
      // Holds the last picture until the next page takes over.
      this.flight.t = Math.min(1, this.flight.t + dt / DIVE)
      const { t } = this.flight
      this.fade = 1 - smooth(clamp01(t / 0.6))
      this.placeCamera(t * t * (1.6 - 0.6 * t))
      if (t === 1) this.flight.arrive()
    }
    if (!this.reducedMotion) {
      // Sweeping the pointer across stirs the leaves, and so does the odd gust of its own.
      const swept = Math.min(1, Math.abs(this.look - this.lastLook) * 3)
      const breeze = 0.45 * Math.max(0, Math.sin(this.time * 0.31) * Math.sin(this.time * 0.13 + 1)) ** 2
      const goal = Math.max(swept, breeze)
      this.gust += (goal - this.gust) * (1 - Math.exp(-dt * (goal > this.gust ? 5 : 0.9)))
      this.lastLook += (this.look - this.lastLook) * (1 - Math.exp(-dt * 4))
      this.shared.uGust.value = this.gust
    }
    if (!this.holdOrbit) this.orbitAngle += (dt * this.speed * Math.PI * 2) / ORBIT_TURN
    if (!this.reducedMotion) {
      const turn = 0.05 * Math.sin(this.time * 0.22) + this.look * 0.1
      this.world.rotation.y += (turn - this.world.rotation.y) * Math.min(1, dt * 3)
      this.hole.rotation.y = this.world.rotation.y
    }
  }

  draw() {
    if (!this.content || !this.w) return
    const { time: t, grow, fade } = this
    this.shared.uTime.value = t
    this.shared.uGrow.value = grow
    this.shared.uFade.value = fade
    const full = clamp01((grow - 0.75) / 0.3)
    this.halo.material.opacity = (0.2 + 0.1 * pulseAtTips(t)) * full * fade
    this.sparkFade.value = full * fade
    this.scene.updateMatrixWorld()
    this.hits = []
    this.drawSpot()
    this.drawLights(t, grow)
    this.drawWormhole(t, grow)
    this.drawPlanets(clamp01((grow - 0.35) / 0.5))
    if (!this.labelsPlaced) this.placeLabels()
    this.renderer.render(this.scene, this.camera)
  }

  /**
   * How lit up something is, 0..1, easing in and out. Pointing at one star, light or
   * planet lights only that one; a label lights everything it counts.
   */
  lit(sprite, group, index) {
    const { focus } = this
    const on = focus?.group === group && (focus.index === null || focus.index === index)
    const lit = (sprite.userData.lit ?? 0) + ((on ? 1 : 0) - (sprite.userData.lit ?? 0)) * this.ease
    sprite.userData.lit = lit
    if (on && focus.index === index) this.world.worldToLocal(sprite.getWorldPosition(this.spot.position))
    return lit
  }

  /** The glow round the one thing pointed at. */
  drawSpot() {
    const { focus, spot } = this
    const on = focus && focus.index !== null && focus.index >= 0
    const key = on ? `${focus.group}${focus.index}` : ''
    // A new target starts dark, so the glow never jumps across the tree.
    if (on && key !== this.spotKey) {
      this.spotKey = key
      spot.material.opacity = 0
      spot.material.color.set(GLOW[focus.group])
      const planet = focus.group === 'stages' ? this.planets[focus.index].userData.size : 0
      spot.scale.setScalar(planet ? planet * 4.4 : 0.42)
    }
    spot.material.opacity += ((on ? 0.95 : 0) - spot.material.opacity) * this.ease
  }

  /** The certificates' stars and the skills' lights: lit once their twig or root has grown. */
  drawLights(t, grow) {
    const stars = smooth(clamp01((grow - 0.9) / 0.16)) * this.fade
    const pulse = pulseAtTips(t)
    this.stars.forEach((star, i) => {
      const glow = this.starGlows[i]
      // Carried by the wind with the twig it sits on.
      wind(star.position.copy(star.userData.rest), 1, t, this.gust)
      glow.position.copy(star.position)
      const size = stars * (1 + 0.5 * pulse + 0.8 * this.lit(star, 'certs', i))
      star.scale.setScalar(star.userData.size * size * (0.88 + 0.12 * Math.sin(t * 1.8 + star.userData.phase)))
      glow.scale.setScalar(glow.userData.size * stars)
      this.addHit(star, 'certs', i, 20)
    })
    const roots = smooth(clamp01((grow - 0.85) / 0.2)) * this.fade
    this.roots.forEach((light, i) => {
      const core = this.rootCores[i]
      wind(light.position.copy(light.userData.rest), 1, t, this.gust)
      core.position.copy(light.position)
      const size = roots * (1 + 0.6 * pulse + 0.6 * this.lit(light, 'skills', i))
      light.scale.setScalar(light.userData.size * size * (0.85 + 0.15 * Math.sin(t * 1.5 + light.userData.phase)))
      core.scale.setScalar(core.userData.size * size)
      this.addHit(light, 'skills', i, 16)
    })
  }

  /** The wormhole opens as the crown fills out. */
  drawWormhole(t, grow) {
    const open = smooth(clamp01((grow - 0.6) / 0.5))
    this.holeUniforms.uOpen.value = open
    const glow = this.focus?.group === 'projects' ? 1.7 : 1
    this.holeUniforms.uGlow.value += (glow - this.holeUniforms.uGlow.value) * this.ease
    this.projectLights.forEach((light, i) => {
      const a = 2.3 - t * 0.3 + (i / this.projectLights.length) * Math.PI * 2
      const r = WORMHOLE.r * 0.9 * open
      light.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.07)
      light.scale.setScalar(light.userData.size * open * (1 + 0.6 * this.lit(light, 'projects', i)) * (0.9 + 0.1 * Math.sin(t * 2 + i)))
      this.addHit(light, 'projects', i, 18)
    })
    // The part of the disc that shows round the tree; see hitAt.
    const p = this.projectWorld(this.hole.position)
    const radius = WORMHOLE.r * this.scale * p.near
    this.hits.push({ group: 'projects', index: -1, x: p.x, y: p.y, r: radius })
    if (!this.flight) this.lensUniforms.uPixels.value = radius
    /** Where this scene draws the stars itself, in pixels: solid out to `inner`, faded out by `outer`. */
    this.lensCircle = { x: p.x, y: p.y, inner: radius * LENS_REACH[0], outer: radius * LENS_REACH[1], strength: open }
  }

  /** @param {number} show  0..1 as they arrive. */
  drawPlanets(show) {
    this.orbitLines?.forEach((line) => {
      line.material.opacity = (this.focus?.group === 'stages' && this.focus.index === null ? 0.7 : 0.34) * show * this.fade
    })
    this.planets.forEach((sprite, i) => {
      // In order round the tree, on the inner and outer ring by turns. The page
      // opens with the stage they're at now just coming round the front.
      const a = Math.PI * 0.36 - ((i - this.current) / this.planets.length) * Math.PI * 2 + this.orbitAngle
      const ring = this.orbitRadii[i % 2]
      sprite.position.set(Math.cos(a) * ring, ORBIT_Y, Math.sin(a) * ring)
      const { width, height } = sprite.userData
      const size = sprite.userData.size * (this.w < 640 ? 1.15 : 1) * smooth(clamp01(show * 1.6 - i * 0.08))
      sprite.scale.set(width * size, height * size, 1)
      sprite.material.opacity = this.fade
      this.lit(sprite, 'stages', i)

      const p = this.project(sprite.position)
      const radius = (size / 2) * this.scale * p.near
      this.hits.push({ group: 'stages', index: i, x: p.x, y: p.y, r: Math.max(20, radius + 6) })

      // Its name and the photo travel with it, and fade back when it goes behind the tree.
      const behind = Math.sin(a) < -0.1
      const hidden = behind && Math.abs(p.x - this.centerX) < this.scale * 0.4
      const shown = show < 0.95 ? 0 : hidden ? 0.15 : behind ? 0.75 : 1
      const name = this.overlay.names[i]
      if (name) {
        const x = Math.min(this.w - 44, Math.max(44, p.x))
        name.style.transform = `translate(${x.toFixed(1)}px, ${(p.y + radius + 4).toFixed(1)}px) translateX(-50%)`
        name.style.opacity = String(shown)
      }
      const { pin } = this.overlay
      if (pin && this.content.stages[i].status === 'current') {
        pin.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y - radius - 2).toFixed(1)}px) translate(-50%, -100%)`
        pin.style.opacity = String(shown)
        pin.classList.toggle('here-pin--behind', behind)
      }
    })
  }

  /** Put the four counted labels by the part of the tree they count. */
  placeLabels() {
    const { labels } = this.overlay
    if (!labels.certs) return
    this.labelsPlaced = true
    /** @type {Record<Group, [number, number, number]>} */
    const anchors = this.wide
      ? { certs: [1.44, 2.14, 0], skills: [1.36, -0.68, 0], projects: [1.95, 1.62, 0], stages: [-2.4, -0.3, 0.6] }
      : { certs: [1.2, 2.5, 0], skills: [0.95, -0.9, 0], projects: [1.5, 2.04, 0], stages: [-1.38, -0.62, 0.4] }
    for (const [group, at] of Object.entries(anchors)) {
      const el = labels[group]
      if (!el) continue
      const p = this.project(new THREE.Vector3(...at))
      const half = el.offsetWidth / 2
      const left = Math.min(this.w - half - 8, Math.max(half + 8, p.x))
      const top = Math.min(this.h - 46, Math.max(0, p.y - 22))
      el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px) translateX(-50%)`
    }
  }

  /** Where a point of the tree's space is on screen, in pixels, and how near (1 = at the tree). @param {THREE.Vector3} position */
  project(position) {
    return this.projectWorld(this.tmp2.copy(position).applyMatrix4(this.world.matrixWorld))
  }

  /** The same, for a point of the scene rather than the turning tree. @param {THREE.Vector3} position */
  projectWorld(position) {
    const v = this.tmp.copy(position)
    const near = this.distance / v.distanceTo(this.camera.position)
    v.project(this.camera)
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h, near }
  }

  addHit(object, group, index, r) {
    const { x, y } = this.projectWorld(object.getWorldPosition(this.tmp2))
    this.hits.push({ group, index, x, y, r })
  }

  /** Whether the crown or trunk covers a point, so a click there isn't meant for the wormhole behind. */
  onTree(x, y) {
    const crown = this.project(new THREE.Vector3(CROWN.x, CROWN.y, 0))
    const inCrown = Math.hypot((x - crown.x) / (CROWN.rx * this.scale), (y - crown.y) / (CROWN.ry * this.scale)) < 0.94
    return inCrown || (y > crown.y && Math.abs(x - crown.x) < 0.2 * this.scale)
  }

  /** What's under a point: the nearest thing, with small ones before the wormhole itself (index -1). @param {number} x @param {number} y */
  hitAt(x, y) {
    let best = null
    let bestScore = Infinity
    for (const hit of this.hits) {
      const d = Math.hypot(hit.x - x, hit.y - y)
      const score = d + (hit.index < 0 ? 1000 : 0)
      if (d <= hit.r && score < bestScore && !(hit.index < 0 && this.onTree(x, y))) {
        best = hit
        bestScore = score
      }
    }
    return best
  }

  // ---------------------------------------------------------------- clean-up

  clearContent() {
    if (!this.content) return
    const { stars, starGlows, roots, rootCores, projectLights, planets, orbitLines, tree } = this
    planets.forEach((planet) => planet.material.map.dispose())
    for (const sprite of [stars, starGlows, roots, rootCores, projectLights, planets].flat()) {
      sprite.removeFromParent()
      sprite.material.dispose()
    }
    for (const part of [tree, ...(orbitLines ?? [])]) {
      this.world.remove(part)
      part.geometry.dispose()
      part.material.dispose()
    }
    this.orbitLines = undefined
    this.content = undefined
  }

  dispose() {
    this.setRunning(false)
    this.disposed = true
    this.clearContent()
    for (const part of [this.lens, this.core, this.disk, this.sparks]) {
      part.geometry.dispose()
      part.material.dispose()
    }
    this.halo.material.dispose()
    this.spot.material.dispose()
    this.glowTexture.dispose()
    this.starTexture.dispose()
    this.renderer.dispose()
    // Hand the graphics memory back now; browsers only allow a few 3D drawings at once.
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }
}
