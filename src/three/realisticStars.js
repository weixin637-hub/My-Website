import * as THREE from 'three'
import { SPARKLE, STARS_PER_PX, randomStar } from '../utils/starRecipe'

/*
 * Realistic stars for the 3D scenes: the crisp star dust, bright dots and
 * four-point sparkles of the UI boxes and the owner login page, as distant
 * points in the scene, so they move naturally as the camera turns or travels.
 *
 * A star is always drawn at the same size in pixels, however far away it is
 * (like a real star), and fit() keeps the same number of them per pixel on every screen.
 */

const vertexShader = /* glsl */ `
uniform float uPixelRatio;
uniform float uTime;
uniform vec3 uWrap; // x: left edge, y: width (0 = no drift), z: units per second
attribute float aKind;
attribute float aRadius;
attribute float aOpacity;
attribute float aRand;
attribute vec3 aTint;
varying float vKind;
varying float vRadius;
varying float vOpacity;
varying float vSize;
varying vec3 vTint;
void main() {
  vec3 p = position;
  if (uWrap.y > 0.0) p.x = uWrap.x + mod(p.x - uWrap.x + uTime * uWrap.z, uWrap.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vKind = aKind;
  vRadius = aRadius;
  vTint = aTint;
  // Dots and sparkles twinkle gently, each at its own speed; the dust is steady.
  float twinkle = uTime > 0.0 && aKind > 0.5 ? 0.82 + 0.18 * sin(uTime * (1.2 + 2.5 * aRand) + aRand * 50.0) : 1.0;
  vOpacity = aOpacity * twinkle;
  vSize = 2.0 * max(aRadius, aKind > 1.5 ? ${SPARKLE.halo.toFixed(1)} : 0.0) + 2.0;
  gl_PointSize = vSize * uPixelRatio;
}
`

const fragmentShader = /* glsl */ `
uniform float uPixelRatio;
varying float vKind;
varying float vRadius;
varying float vOpacity;
varying float vSize;
varying vec3 vTint;

// How much of this pixel a disc of radius r covers. (Softening the edge adds a
// little light, which shows on the tiniest stars; taking 1/12 off evens it out.)
float disc(float d, float r) {
  float R = r * uPixelRatio;
  return clamp(sqrt(max(R * R - 1.0 / 12.0, 0.0)) - d * uPixelRatio + 0.5, 0.0, 1.0);
}
// How much of this pixel a line of half-width w covers, at distance x from its middle.
float strip(float x, float w) {
  float h = 0.5 / uPixelRatio;
  return clamp((min(w, x + h) - max(-w, x - h)) * uPixelRatio, 0.0, 1.0);
}
// Four spikes of length len that taper to a point.
float spikes(vec2 p, float len) {
  vec2 a = abs(p);
  vec2 w = ${(SPARKLE.spikeWidth * Math.SQRT1_2).toFixed(4)} * max(vec2(0.0), 1.0 - a / len);
  return max(a.y < len ? strip(a.x, w.y) : 0.0, a.x < len ? strip(a.y, w.x) : 0.0);
}

void main() {
  vec2 p = (gl_PointCoord - 0.5) * vSize; // CSS px from the star's centre
  float d = length(p);
  float cover;
  if (vKind < 1.5) {
    cover = disc(d, vRadius);
  } else {
    vec2 q = vec2(p.x + p.y, p.x - p.y) * 0.70711;
    cover = 1.0
      - (1.0 - ${SPARKLE.haloOpacity} * disc(d, ${SPARKLE.halo.toFixed(1)}))
      * (1.0 - spikes(p, vRadius))
      * (1.0 - ${SPARKLE.diagonalOpacity} * spikes(q, vRadius * ${SPARKLE.diagonal}))
      * (1.0 - disc(d, ${SPARKLE.core}));
  }
  float alpha = cover * vOpacity;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(vTint, alpha); // the tints are already screen (sRGB) colours
}
`

const KINDS = { dust: 0, dot: 1, sparkle: 2 }
const SPHERE_RADIUS = 100

class RealisticStars {
  /**
   * @param {object} o
   * @param {number} o.max               Most stars ever needed (very large screens).
   * @param {(out: THREE.Vector3) => void} o.place  Puts one star somewhere in the sky.
   * @param {number} o.pixelRatio        The renderer's pixel ratio.
   * @param {boolean} [o.reducedMotion]  No twinkle or drift.
   */
  constructor({ max, place, pixelRatio, reducedMotion = false }) {
    this.max = max
    this.reducedMotion = reducedMotion
    const position = new Float32Array(max * 3)
    const tint = new Float32Array(max * 3)
    const kind = new Float32Array(max)
    const radius = new Float32Array(max)
    const opacity = new Float32Array(max)
    const rand = new Float32Array(max)
    const v = new THREE.Vector3()
    for (let i = 0; i < max; i++) {
      const star = randomStar()
      place(v)
      position.set([v.x, v.y, v.z], i * 3)
      const hex = parseInt(star.tint.slice(1), 16)
      tint.set([(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255], i * 3)
      kind[i] = KINDS[star.kind]
      radius[i] = star.r
      opacity[i] = star.opacity
      rand[i] = Math.random()
    }
    this.geometry = new THREE.BufferGeometry()
    this.geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
    this.geometry.setAttribute('aTint', new THREE.BufferAttribute(tint, 3))
    this.geometry.setAttribute('aKind', new THREE.BufferAttribute(kind, 1))
    this.geometry.setAttribute('aRadius', new THREE.BufferAttribute(radius, 1))
    this.geometry.setAttribute('aOpacity', new THREE.BufferAttribute(opacity, 1))
    this.geometry.setAttribute('aRand', new THREE.BufferAttribute(rand, 1))
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uPixelRatio: { value: pixelRatio },
        uTime: { value: 0 },
        uWrap: { value: new THREE.Vector3() },
      },
      transparent: true,
      depthWrite: false,
    })
    this.points = new THREE.Points(this.geometry, this.material)
    this.points.renderOrder = -1 // behind everything else in the scene
    this.points.frustumCulled = false
  }

  /** Show `count` of the stars. @param {number} count */
  show(count) {
    this.geometry.setDrawRange(0, Math.min(this.max, Math.round(count)))
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}

/** Stars all around the camera, infinitely far away (for scenes you orbit). */
export class StarSphere extends RealisticStars {
  /** @param {{ pixelRatio: number, reducedMotion?: boolean, spin?: number }} o  spin: drift, radians per second. */
  constructor({ pixelRatio, reducedMotion = false, spin = 0.006 }) {
    super({ max: 40000, pixelRatio, reducedMotion, place: (v) => v.randomDirection().multiplyScalar(SPHERE_RADIUS) })
    this.spin = reducedMotion ? 0 : spin
  }

  /** Call when the view changes size. @param {number} w @param {number} h @param {number} fov vertical, degrees */
  fit(w, h, fov) {
    const ty = Math.tan(THREE.MathUtils.degToRad(fov / 2))
    const tx = (ty * w) / h
    // The share of the whole sky that the camera sees.
    const solidAngle = 4 * Math.asin((tx * ty) / Math.sqrt((1 + tx * tx) * (1 + ty * ty)))
    // A wide view packs the stars towards its middle, where the scene itself hides
    // most of them; a few more make the sides as full as the other pages.
    this.show((1.12 * STARS_PER_PX * w * h * 4 * Math.PI) / solidAngle)
  }

  /** Call every frame. @param {number} dt @param {number} t @param {THREE.Camera} camera */
  update(dt, t, camera) {
    this.points.position.copy(camera.position)
    if (this.reducedMotion) return
    this.material.uniforms.uTime.value = t
    this.points.rotation.y += dt * this.spin
  }
}

/** Stars floating in a shell around a point, for depth close to the viewer. */
export class StarCloud extends RealisticStars {
  /** @param {{ pixelRatio: number, count: number, inner: number, outer: number, reducedMotion?: boolean }} o */
  constructor({ pixelRatio, count, inner, outer, reducedMotion = false }) {
    super({
      max: count,
      pixelRatio,
      reducedMotion,
      place: (v) => v.randomDirection().multiplyScalar(inner + Math.random() * (outer - inner)),
    })
  }

  /** Call every frame. @param {number} t */
  update(t) {
    if (!this.reducedMotion) this.material.uniforms.uTime.value = t
  }
}

/**
 * A deep wall of stars behind a scene you travel along (camera looking towards
 * -z): near stars slide past faster than far ones.
 */
export class StarWall extends RealisticStars {
  /** @param {{ pixelRatio: number, length: number, reducedMotion?: boolean, drift?: number }} o
   *  length: how far the camera travels along x, from 0; drift: units per second. */
  constructor({ pixelRatio, length, reducedMotion = false, drift = 0.5 }) {
    const box = { x0: -300, width: length + 600, y0: -160, height: 290, near: 60, far: 260 }
    super({
      max: 30000,
      pixelRatio,
      reducedMotion,
      place: (v) =>
        v.set(
          box.x0 + Math.random() * box.width,
          box.y0 + Math.random() * box.height,
          -box.near - Math.random() * (box.far - box.near),
        ),
    })
    this.box = box
    if (!reducedMotion) this.material.uniforms.uWrap.value.set(box.x0, box.width, drift)
  }

  /** Call when the view changes size. @param {number} h @param {number} fov vertical, degrees @param {number} cameraZ */
  fit(h, fov, cameraZ) {
    const { width, height, near, far } = this.box
    const focal = h / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2))) // in px
    const a = near + cameraZ
    const b = far + cameraZ
    const meanSquareDistance = (a * a + a * b + b * b) / 3
    this.show((STARS_PER_PX * focal * focal * width * height) / meanSquareDistance)
  }

  /** Call every frame. @param {number} t */
  update(t) {
    if (!this.reducedMotion) this.material.uniforms.uTime.value = t
  }
}
