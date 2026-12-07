import * as THREE from 'three'
import { GLOW_DOT } from './shaders/chunks'
import { makeBubbleTexture } from './textures'

/*
 * Background sky for the 3D scenes: a distant, twinkling starfield on a big shell around the scene, so the
 * background is a night sky instead of plain black. Stars vary in size and
 * colour (mostly white, some blue and violet, a few warm), and a handful are
 * bright "hero" stars. Being far away, they barely shift as the camera orbits,
 * which gives a gentle sense of depth.
 */

const vertexShader = /* glsl */ `
uniform float uSize;
uniform float uTime;
attribute float aSize;
attribute float aRand;
attribute vec3 aColor;
varying vec3 vColor;
varying float vTwinkle;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  // Each star twinkles at its own speed; bigger stars twinkle a little less.
  float tw = sin(uTime * (0.6 + aRand * 2.2) + aRand * 40.0);
  vTwinkle = 0.62 + 0.38 * tw * (1.0 - aSize * 0.12);
  vColor = aColor;
  gl_PointSize = max(2.0, uSize * aSize / -mv.z);
}
`

const fragmentShader = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;
varying float vTwinkle;
${GLOW_DOT}
void main() {
  gl_FragColor = vec4(vColor * glowDot(1.4) * vTwinkle * uOpacity, 1.0);
}
`

const PALETTE = [
  [new THREE.Color('#ffffff'), 0.5],
  [new THREE.Color('#cfe0ff'), 0.22],
  [new THREE.Color('#d9c8ff'), 0.16],
  [new THREE.Color('#ffe6c4'), 0.12],
]

function pickColor() {
  let r = Math.random()
  for (const [c, p] of PALETTE) {
    if ((r -= p) <= 0) return c
  }
  return PALETTE[0][0]
}

export class Starfield {
  /**
   * @param {object} o
   * @param {number} o.count        How many stars.
   * @param {number} o.radiusMin    Nearest star distance from the centre.
   * @param {number} o.radiusMax    Farthest star distance (keep inside the camera's far plane).
   * @param {number} o.pixelRatio   Renderer pixel ratio, so stars look the same on every screen.
   * @param {number} [o.size]       Overall star size.
   * @param {number} [o.opacity]
   * @param {number} [o.spin]       Slow drift, in radians per second.
   * @param {boolean} [o.reducedMotion]  No twinkle or drift.
   */
  constructor({ count, radiusMin, radiusMax, pixelRatio, size = 560, opacity = 1, spin = 0.006, reducedMotion = false }) {
    this.spin = reducedMotion ? 0 : spin
    this.reducedMotion = reducedMotion

    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const rnd = new Float32Array(count)
    const v = new THREE.Vector3()
    for (let i = 0; i < count; i++) {
      v.randomDirection().multiplyScalar(radiusMin + Math.random() * (radiusMax - radiusMin))
      pos.set([v.x, v.y, v.z], i * 3)
      const c = pickColor()
      col.set([c.r, c.g, c.b], i * 3)
      // Mostly small stars, with about 2% bright hero stars.
      sizes[i] = Math.random() < 0.02 ? 2.6 + Math.random() * 1.4 : 0.6 + Math.random() ** 2.5 * 1.6
      rnd[i] = Math.random()
    }

    this.geometry = new THREE.BufferGeometry()
    this.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    this.geometry.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1))
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uSize: { value: size * pixelRatio },
        uTime: { value: 0 },
        uOpacity: { value: opacity },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.points = new THREE.Points(this.geometry, this.material)
    // Drawn first, behind everything else.
    this.points.renderOrder = -1
    this.points.frustumCulled = false
  }

  /** Call every frame. @param {number} dt @param {number} t */
  update(dt, t) {
    if (this.reducedMotion) return
    this.material.uniforms.uTime.value = t
    this.points.rotation.y += dt * this.spin
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}

/*
 * Soft nebula clouds painted on the inside of a huge sphere around the scene,
 * so they surround the camera from every angle as it orbits. Additive and
 * faint, so the clouds tint the dark sky without competing with the scene.
 */
export class NebulaSky {
  /**
   * @param {object} o
   * @param {number} o.radius        Keep inside the camera's far plane minus the max zoom-out.
   * @param {string[]} o.colors      Cloud colours.
   * @param {number} [o.opacity]
   * @param {number} [o.brightness]  Boosts the painted clouds (1 = as painted).
   * @param {number} [o.spin]        Slow drift, in radians per second.
   * @param {boolean} [o.reducedMotion]
   * @param {number} [o.seed]        Changes the cloud layout.
   */
  constructor({ radius, colors, opacity = 0.5, brightness = 1, spin = 0.004, reducedMotion = false, seed = 5 }) {
    this.spin = reducedMotion ? 0 : spin
    this.texture = makeBubbleTexture(colors, seed, 2048, 1024, 0)
    this.geometry = new THREE.SphereGeometry(radius, 48, 32)
    this.material = new THREE.MeshBasicMaterial({
      map: this.texture,
      color: new THREE.Color().setScalar(brightness),
      side: THREE.BackSide,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.mesh = new THREE.Mesh(this.geometry, this.material)
    this.mesh.renderOrder = -2 // behind the stars and everything else
    this.mesh.frustumCulled = false
  }

  /** Call every frame. @param {number} dt */
  update(dt) {
    this.mesh.rotation.y += dt * this.spin
  }

  dispose() {
    this.texture.dispose()
    this.geometry.dispose()
    this.material.dispose()
  }
}
