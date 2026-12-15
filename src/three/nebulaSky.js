import * as THREE from 'three'
import { makeBubbleTexture } from './textures'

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
    this.texture = makeBubbleTexture(colors, seed, 2048, 1024)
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
