import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { makeGlowTexture } from './textures'

/**
 * Shared base for the orbit-style 3D pages (certificate galaxy, projects vortex).
 *
 * It owns everything those scenes have in common:
 *  - renderer, camera and OrbitControls (drag to orbit, scroll/pinch to zoom)
 *  - glowing clickable nodes with keyboard-accessible HTML labels
 *  - click-vs-drag detection, hover state, camera fly-to / zoom / reset
 *  - label positioning, the animation loop, resize handling and clean-up
 *
 * Subclasses build their own scenery, call `this.start()` once ready, and may
 * override the hooks `update(dt, t)`, `onNodeOpened(id)` and `disposeScene()`.
 *
 * @typedef {object} NodeDescriptor
 * @property {string} id
 * @property {THREE.Vector3} position   Position inside `this.nodeGroup`.
 * @property {THREE.ColorRepresentation} color
 * @property {string} title             Label text.
 * @property {string} [subtitle]        Optional second label line.
 * @property {string} ariaLabel         Screen-reader text for the label button.
 */
export class OrbitNodeScene {
  /**
   * @param {HTMLElement} container   Element the canvas is added to.
   * @param {HTMLElement} labelLayer  Element the HTML node labels are added to.
   * @param {object} options
   */
  constructor(container, labelLayer, options) {
    const {
      onSelect,
      reducedMotion = false,
      antialias = true,
      clearColor = '#05030c',
      homeCamera,
      introCamera = homeCamera,
      introDuration = 2.6,
      maxDistance = 26,
      minPolarAngle = 0,
      maxPolarAngle = Math.PI,
      reducedMotionSpeed = 1,
      glowColors = ['rgba(255,255,255,1)', 'rgba(255,200,240,0.5)'],
      node = {},
      label = {},
    } = options

    this.container = container
    this.labelLayer = labelLayer
    this.onSelect = onSelect
    this.reducedMotion = reducedMotion
    this.speed = reducedMotion ? reducedMotionSpeed : 1
    this.homeCamera = homeCamera.clone()
    this.introDuration = introDuration
    /** Node look: base scale, twinkle, hover growth, focus distance. */
    this.nodeOptions = {
      scale: 0.9,
      twinkleSpeed: 2,
      twinkleInReducedMotion: false,
      hoverScale: 1.35,
      depthTest: true,
      focusDistance: 3.2,
      minFocusElevation: null,
      className: 'scene-label galaxy-label',
      ...node,
    }
    /** Label look: how fast labels fade with distance, when they collapse to a dot. */
    this.labelOptions = { fadeRange: 14, minOpacity: 0.35, compactBeyond: null, ...label }

    /** @type {{ id: string, sprite: THREE.Sprite, label: HTMLButtonElement }[]} */
    this.nodes = []
    this.paused = false
    this.flight = null
    this.time = 0
    this.hovered = null
    this.downAt = null
    this.clock = new THREE.Clock()
    this.tmp = new THREE.Vector3()
    this.raycaster = new THREE.Raycaster()
    this.pointer = new THREE.Vector2()

    const w = container.clientWidth
    const h = container.clientHeight
    this.mobile = w < 768
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2)

    this.renderer = new THREE.WebGLRenderer({ antialias, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(this.pixelRatio)
    this.renderer.setSize(w, h)
    this.renderer.setClearColor(clearColor, 1)
    const el = this.renderer.domElement
    el.style.touchAction = 'none'
    el.style.cursor = 'grab'
    el.setAttribute('aria-hidden', 'true')
    container.appendChild(el)

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(55, w / h, 0.05, 200)
    this.camera.position.copy(reducedMotion ? homeCamera : introCamera)

    this.controls = new OrbitControls(this.camera, el)
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.06,
      minDistance: 1.2,
      maxDistance,
      zoomToCursor: true,
      zoomSpeed: 0.9,
      rotateSpeed: 0.6,
      minPolarAngle,
      maxPolarAngle,
    })
    this.controls.target.set(0, 0, 0)
    this.controls.addEventListener('start', () => {
      this.flight = null
    })

    this.glowTex = makeGlowTexture(glowColors[0], glowColors[1])
    /** Subclasses add this to their scene graph; nodes are placed inside it. */
    this.nodeGroup = new THREE.Group()

    this.bindPointer()
    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.tick = this.tick.bind(this)
  }

  /** Begin the intro flight and the animation loop (call after building the scene). */
  start() {
    if (!this.reducedMotion) this.flyTo(new THREE.Vector3(), this.homeCamera.clone(), this.introDuration)
    this.raf = requestAnimationFrame(this.tick)
  }

  // ---------------------------------------------------------------- hooks
  /** Per-frame scene animation. @param {number} _dt @param {number} _t */
  update(_dt, _t) {}
  /** Called when a node is opened (clicked or its label activated). @param {string} _id */
  onNodeOpened(_id) {}
  /** Dispose subclass-owned geometries, materials and textures. */
  disposeScene() {}

  // ---------------------------------------------------------------- nodes
  /**
   * Replace all nodes.
   * @template T
   * @param {T[]} items
   * @param {(item: T, index: number, items: T[]) => NodeDescriptor} describe
   */
  setNodes(items, describe) {
    this.clearNodes()
    items.forEach((item, i) => {
      const d = describe(item, i, items)
      const color = new THREE.Color(d.color)
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color,
          transparent: true,
          depthWrite: false,
          depthTest: this.nodeOptions.depthTest,
          blending: THREE.AdditiveBlending,
        }),
      )
      sprite.position.copy(d.position)
      sprite.scale.setScalar(this.nodeOptions.scale)
      if (!this.nodeOptions.depthTest) sprite.renderOrder = 2
      sprite.userData = { id: d.id, phase: Math.random() * Math.PI * 2 }
      this.nodeGroup.add(sprite)

      const label = this.createLabel(d, color)
      this.labelLayer.appendChild(label)
      this.nodes.push({ id: d.id, sprite, label })
    })
  }

  /** @param {NodeDescriptor} d @param {THREE.Color} color */
  createLabel(d, color) {
    const label = document.createElement('button')
    label.type = 'button'
    label.className = this.nodeOptions.className
    label.setAttribute('aria-label', d.ariaLabel)
    const dot = document.createElement('span')
    dot.className = 'galaxy-label-dot'
    dot.style.background = `#${color.getHexString()}`
    const text = document.createElement('span')
    text.className = 'galaxy-label-text'
    const title = document.createElement('span')
    title.className = 'galaxy-label-title'
    title.textContent = d.title
    text.appendChild(title)
    if (d.subtitle) {
      const sub = document.createElement('span')
      sub.className = 'galaxy-label-sub'
      sub.textContent = d.subtitle
      text.appendChild(sub)
    }
    label.append(dot, text)
    label.addEventListener('click', () => this.select(d.id))
    label.addEventListener('focus', () => this.focusNode(d.id, false))
    return label
  }

  clearNodes() {
    this.nodes.forEach((n) => {
      n.sprite.material.dispose()
      this.nodeGroup.remove(n.sprite)
      n.label.remove()
    })
    this.nodes = []
    this.hovered = null
  }

  // ---------------------------------------------------------------- input
  bindPointer() {
    const el = this.renderer.domElement
    this.onPointerDown = (e) => {
      this.downAt = { x: e.clientX, y: e.clientY }
    }
    this.onPointerUp = (e) => {
      if (!this.downAt) return
      const moved = Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y)
      this.downAt = null
      if (moved > 6) return // a drag, not a click
      const hit = this.pick(e)
      if (hit) this.select(hit.userData.id)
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
  }

  /** @param {PointerEvent} e @returns {THREE.Sprite | null} */
  pick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hit = this.raycaster.intersectObjects(
      this.nodes.map((n) => n.sprite),
      false,
    )[0]
    return /** @type {THREE.Sprite | null} */ (hit?.object ?? null)
  }

  // ---------------------------------------------------------------- camera
  /** Smoothly fly the camera to look at `target` from `camPos`. */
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

  /** Fly to a node; when `open` is true also report it as selected. */
  focusNode(id, open = true) {
    const node = this.nodes.find((n) => n.id === id)
    if (!node) return
    const world = node.sprite.getWorldPosition(new THREE.Vector3())
    const dir = this.camera.position.clone().sub(this.controls.target).normalize()
    const { focusDistance, minFocusElevation } = this.nodeOptions
    if (minFocusElevation !== null && dir.y < minFocusElevation) {
      dir.y = minFocusElevation
      dir.normalize()
    }
    this.flyTo(world, world.clone().add(dir.multiplyScalar(focusDistance)), 1.3)
    if (open) {
      this.onNodeOpened(id)
      this.onSelect?.(id)
    }
  }

  select(id) {
    this.focusNode(id, true)
  }

  resetView() {
    this.flyTo(new THREE.Vector3(), this.homeCamera.clone(), 1.4)
  }

  /** Zoom by a factor (<1 = in, >1 = out), within the controls' distance limits. */
  zoom(factor) {
    const offset = this.camera.position.clone().sub(this.controls.target)
    const len = THREE.MathUtils.clamp(offset.length() * factor, this.controls.minDistance, this.controls.maxDistance)
    this.flyTo(this.controls.target.clone(), this.controls.target.clone().add(offset.setLength(len)), 0.5)
  }

  /** Pause the scene's own rotation (e.g. while a details panel is open). */
  setPaused(paused) {
    this.paused = paused
  }

  // ---------------------------------------------------------------- frame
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
    const { fadeRange, minOpacity, compactBeyond } = this.labelOptions
    const camDist = this.camera.position.distanceTo(this.controls.target)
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
      // Closer nodes get clearer, larger labels.
      const near = THREE.MathUtils.clamp(1 - (dist - 2) / fadeRange, minOpacity, 1)
      n.label.style.transform = `translate(${x}px, ${y}px) translate(-9px, -50%) scale(${0.85 + near * 0.2})`
      n.label.style.opacity = String(near)
      n.label.style.pointerEvents = 'auto'
      if (compactBeyond !== null) n.label.classList.toggle('is-compact', !(camDist < compactBeyond || near > 0.6))
    }
  }

  tick() {
    this.raf = requestAnimationFrame(this.tick)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    this.time += dt * this.speed
    const t = this.time

    this.update(dt, t)

    if (this.flight) {
      const f = this.flight
      f.t += dt / f.duration
      const k = f.t >= 1 ? 1 : 1 - Math.pow(1 - f.t, 3)
      this.controls.target.lerpVectors(f.fromTarget, f.toTarget, k)
      this.camera.position.lerpVectors(f.fromCam, f.toCam, k)
      if (f.t >= 1) this.flight = null
    }

    const { scale, twinkleSpeed, twinkleInReducedMotion, hoverScale } = this.nodeOptions
    const twinkle = !this.reducedMotion || twinkleInReducedMotion
    for (const n of this.nodes) {
      const tw = twinkle ? 1 + Math.sin(t * twinkleSpeed + n.sprite.userData.phase) * 0.12 : 1
      n.sprite.scale.setScalar(scale * tw * (n.sprite === this.hovered ? hoverScale : 1))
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
    this.clearNodes()
    this.disposeScene()
    this.glowTex.dispose()
    this.renderer.dispose()
    el.remove()
  }
}
