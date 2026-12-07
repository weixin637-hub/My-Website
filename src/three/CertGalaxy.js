import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { makeGlowTexture } from './textures'

const PARAMS = {
  radius: 7,
  branches: 3,
  spin: 1.05,
  randomness: 0.38,
  randomnessPower: 3,
  insideColor: '#ffbe73',
  outsideColor: '#c0307a',
}

const HOME_CAMERA = new THREE.Vector3(0, 5.2, 9.5)
const INTRO_CAMERA = new THREE.Vector3(0, 16, 22)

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
 */
export class CertGalaxy {
  constructor(container, labelLayer, { onSelect, reducedMotion = false } = {}) {
    this.container = container
    this.labelLayer = labelLayer
    this.onSelect = onSelect
    this.reducedMotion = reducedMotion
    this.nodes = []
    this.paused = false
    this.flight = null
    this.clock = new THREE.Clock()
    this.tmp = new THREE.Vector3()

    const w = container.clientWidth
    const h = container.clientHeight
    const mobile = w < 768
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2)

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(this.pixelRatio)
    this.renderer.setSize(w, h)
    this.renderer.setClearColor('#05030c', 1)
    container.appendChild(this.renderer.domElement)
    this.renderer.domElement.style.touchAction = 'none'
    this.renderer.domElement.setAttribute('aria-hidden', 'true')

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(55, w / h, 0.05, 200)
    this.camera.position.copy(reducedMotion ? HOME_CAMERA : INTRO_CAMERA)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.06
    this.controls.minDistance = 1.2
    this.controls.maxDistance = 26
    this.controls.zoomToCursor = true
    this.controls.zoomSpeed = 0.9
    this.controls.rotateSpeed = 0.6
    this.controls.maxPolarAngle = Math.PI * 0.82
    this.controls.target.set(0, 0, 0)
    this.controls.addEventListener('start', () => {
      this.flight = null
      this.userInteracting = true
    })
    this.controls.addEventListener('end', () => {
      this.userInteracting = false
    })

    this.galaxy = new THREE.Group()
    this.scene.add(this.galaxy)
    this.buildGalaxy(mobile ? 32000 : 70000, mobile ? 500 : 1100)
    this.buildBackground(mobile ? 1500 : 3000)

    this.nodeGroup = new THREE.Group()
    this.galaxy.add(this.nodeGroup)
    this.glowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,200,240,0.5)')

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
      if (hit) this.select(hit.userData.cert.id)
    }
    this.onPointerMove = (e) => {
      if (e.pointerType !== 'mouse') return
      const hit = this.pick(e)
      if (hit !== this.hovered) {
        this.hovered = hit
        this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab'
        this.nodes.forEach((n) => n.label.classList.toggle('is-hovered', n.sprite === hit))
      }
    }
    const el = this.renderer.domElement
    el.style.cursor = 'grab'
    el.addEventListener('pointerdown', this.onPointerDown)
    el.addEventListener('pointerup', this.onPointerUp)
    el.addEventListener('pointermove', this.onPointerMove)

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)

    if (!reducedMotion) this.flyTo(new THREE.Vector3(0, 0, 0), HOME_CAMERA.clone(), 2.6)

    this.tick = this.tick.bind(this)
    this.raf = requestAnimationFrame(this.tick)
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
    const core = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.coreTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    )
    core.scale.setScalar(3.4)
    this.galaxy.add(core)
    this.core = core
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

  /** Place one glowing star per certificate along the spiral arms. */
  setCerts(certs) {
    this.nodes.forEach((n) => {
      n.sprite.material.dispose()
      this.nodeGroup.remove(n.sprite)
      n.label.remove()
    })
    this.nodes = []
    const { radius, branches, spin } = PARAMS
    const n = certs.length
    const palette = ['#ffd6a5', '#ffb3e6', '#c8b6ff', '#a5f3fc', '#fde68a', '#fbcfe8']

    certs.forEach((cert, i) => {
      // Index 0 (e.g. newest) sits nearest the core.
      const r = 1.3 + ((i + 0.5) / Math.max(n, 1)) * (radius - 2.2)
      const angle = ((i % branches) / branches) * Math.PI * 2 + r * spin
      const pos = new THREE.Vector3(Math.cos(angle) * r, 0.12 + (i % 2) * 0.1, Math.sin(angle) * r)

      const color = new THREE.Color(palette[i % palette.length])
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
        }),
      )
      sprite.position.copy(pos)
      sprite.scale.setScalar(0.9)
      sprite.userData = { cert, phase: Math.random() * Math.PI * 2 }
      this.nodeGroup.add(sprite)

      const label = document.createElement('button')
      label.type = 'button'
      label.className = 'scene-label galaxy-label'
      label.setAttribute('aria-label', `Open certificate: ${cert.name}`)
      const dot = document.createElement('span')
      dot.className = 'galaxy-label-dot'
      dot.style.background = `#${color.getHexString()}`
      const text = document.createElement('span')
      text.className = 'galaxy-label-text'
      const title = document.createElement('span')
      title.className = 'galaxy-label-title'
      title.textContent = cert.name
      text.appendChild(title)
      if (cert.issuer) {
        const sub = document.createElement('span')
        sub.className = 'galaxy-label-sub'
        sub.textContent = cert.issuer
        text.appendChild(sub)
      }
      label.append(dot, text)
      label.addEventListener('click', () => this.select(cert.id))
      label.addEventListener('focus', () => this.focusNode(cert.id, false))
      this.labelLayer.appendChild(label)

      this.nodes.push({ id: cert.id, sprite, label })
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

  focusNode(id, open = true) {
    const node = this.nodes.find((n) => n.id === id)
    if (!node) return
    const world = node.sprite.getWorldPosition(new THREE.Vector3())
    const dir = this.camera.position.clone().sub(this.controls.target).normalize()
    if (dir.y < 0.35) dir.y = 0.35
    dir.normalize()
    this.flyTo(world, world.clone().add(dir.multiplyScalar(3.2)), 1.3)
    if (open) this.onSelect?.(id)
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
    const camDist = this.camera.position.distanceTo(this.controls.target)
    for (const n of this.nodes) {
      n.sprite.getWorldPosition(this.tmp)
      const dist = this.tmp.distanceTo(this.camera.position)
      this.tmp.project(this.camera)
      const visible = this.tmp.z < 1 && Math.abs(this.tmp.x) < 1.2 && Math.abs(this.tmp.y) < 1.2
      if (!visible) {
        n.label.style.opacity = '0'
        n.label.style.pointerEvents = 'none'
        n.label.tabIndex = 0
        continue
      }
      const x = (this.tmp.x * 0.5 + 0.5) * w
      const y = (-this.tmp.y * 0.5 + 0.5) * h
      // Closer stars get clearer, larger labels.
      const near = THREE.MathUtils.clamp(1 - (dist - 2) / 14, 0.35, 1)
      const showText = camDist < 16 || near > 0.6
      n.label.style.transform = `translate(${x}px, ${y}px) translate(-9px, -50%) scale(${0.85 + near * 0.2})`
      n.label.style.opacity = String(near)
      n.label.style.pointerEvents = 'auto'
      n.label.classList.toggle('is-compact', !showText)
    }
  }

  tick() {
    this.raf = requestAnimationFrame(this.tick)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const t = this.clock.elapsedTime

    if (!this.reducedMotion && !this.paused) {
      this.galaxy.rotation.y += dt * 0.035
      this.bg.rotation.y += dt * 0.004
    }

    if (this.flight) {
      const f = this.flight
      f.t += dt / f.duration
      const k = f.t >= 1 ? 1 : 1 - Math.pow(1 - f.t, 3)
      this.controls.target.lerpVectors(f.fromTarget, f.toTarget, k)
      this.camera.position.lerpVectors(f.fromCam, f.toCam, k)
      if (f.t >= 1) this.flight = null
    }

    for (const n of this.nodes) {
      const pulse = this.reducedMotion ? 1 : 1 + Math.sin(t * 2 + n.sprite.userData.phase) * 0.12
      const hover = n.sprite === this.hovered ? 1.35 : 1
      n.sprite.scale.setScalar(0.9 * pulse * hover)
    }
    if (!this.reducedMotion) this.core.material.opacity = 0.85 + Math.sin(t * 0.8) * 0.15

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
    ;[this.dustGeo, this.blockGeo, this.bgGeo].forEach((g) => g.dispose())
    ;[this.dust, this.blocks, this.bg].forEach((p) => p.material.dispose())
    this.core.material.dispose()
    this.coreTex.dispose()
    this.glowTex.dispose()
    this.renderer.dispose()
    el.remove()
  }
}
