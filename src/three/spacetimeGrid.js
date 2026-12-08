import * as THREE from 'three'

/*
 * "Space-time fabric" floors for the Projects vortex: a square grid of thin
 * light lines above and below the hourglass. Far from the centre each floor
 * is flat; towards the middle it curves into a funnel that follows the
 * hourglass's own shape, so the grid flows into the light strands. Gentle
 * ripples travel outward across it.
 *
 * Both floors are one set of lines: the lower floor is the upper one
 * mirrored. Lines are drawn additively with no depth writes, like the
 * strands, and fade with distance so the dense far grid never shimmers.
 */

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uRipple;
uniform float uLevel;
uniform float uMouth;
uniform float uCut;
varying float vWell;
varying float vFade;
void main() {
  vec3 p = position;
  float r = length(p.xz);
  // Slow ripples moving outward over the flat part of the floor.
  float calm = smoothstep(uMouth, uMouth + 5.0, r) * (1.0 - smoothstep(18.0, 40.0, r));
  p.y += uRipple * sin(r * 0.55 - uTime * 1.1) * calm;

  // 0 on the flat floor, 1 at the bottom of the funnel.
  vWell = clamp((uLevel - position.y) / (uLevel - uCut), 0.0, 1.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  // Fade out far from the centre and far from the camera, and fade in at the
  // bottom of the funnel where the light strands take over.
  vFade = (1.0 - smoothstep(26.0, 46.0, r))
        * (1.0 - smoothstep(38.0, 90.0, -mv.z))
        * smoothstep(0.0, 0.35, 1.0 - vWell);
  gl_Position = projectionMatrix * mv;
}
`

const fragmentShader = /* glsl */ `
uniform vec3 uFlat;
uniform vec3 uDeep;
uniform float uOpacity;
varying float vWell;
varying float vFade;
void main() {
  // Pale cyan-white on the floor, purple and a little brighter down the funnel.
  vec3 col = mix(uFlat, uDeep, smoothstep(0.05, 0.8, vWell));
  float a = uOpacity * vFade * (1.0 + vWell * 0.8);
  gl_FragColor = vec4(col * a, 1.0);
}
`

export class SpacetimeGrid {
  /**
   * @param {object} o
   * @param {number} o.waist     Hourglass waist radius.
   * @param {number} o.flare     How quickly the hourglass widens.
   * @param {number} o.halfH     Hourglass half height (where the strands end).
   * @param {boolean} [o.mobile] Fewer, wider-spaced lines on small screens.
   * @param {boolean} [o.reducedMotion] No ripples.
   */
  constructor({ waist, flare, halfH, mobile = false, reducedMotion = false }) {
    const level = halfH + 2 // height of the flat floor, a little above the strands' open end
    const cut = halfH * 0.62 // the grid stops this far down the funnel, inside the strands
    const extent = mobile ? 40 : 48 // half width of the floor
    const spacing = mobile ? 2 : 1.6 // grid cell size
    const step = mobile ? 0.8 : 0.6 // distance between points along a line
    const smooth = 3 // how gently the funnel rounds off into the flat floor

    // Height of the hourglass surface at radius r (the funnel), blended smoothly into the flat floor.
    const funnel = (r) => (r <= waist ? -Infinity : flare * Math.sqrt((r / waist) ** 2 - 1))
    const height = (r) => {
      const a = funnel(r)
      if (a === -Infinity) return a
      const h = Math.max(smooth - Math.abs(a - level), 0) / smooth
      return Math.min(a, level) - h * h * smooth * 0.25
    }
    // Radius where the funnel reaches the cut; lines are pulled slightly toward
    // the centre near it, so the grid looks drawn into the well.
    const cutR = waist * Math.sqrt(1 + (cut / flare) ** 2)
    const pinch = (r) => 1 - 0.16 * Math.exp(-Math.max(0, r - cutR) / 7)

    /** @type {number[]} */
    const verts = []
    const lines = Math.round((extent * 2) / spacing)
    const samples = Math.round((extent * 2) / step)
    /** @param {number} u @param {number} w @param {boolean} alongX */
    const point = (u, w, alongX) => {
      const x0 = alongX ? u : w
      const z0 = alongX ? w : u
      const k = pinch(Math.hypot(x0, z0))
      const x = x0 * k
      const z = z0 * k
      return [x, height(Math.hypot(x, z)), z]
    }
    for (const alongX of [true, false]) {
      for (let i = 0; i <= lines; i++) {
        const w = -extent + i * spacing
        let prev = point(-extent, w, alongX)
        for (let j = 1; j <= samples; j++) {
          const next = point(-extent + j * step, w, alongX)
          // Skip the part of the line that would fall through the hole in the middle.
          if (prev[1] >= cut && next[1] >= cut) verts.push(...prev, ...next)
          prev = next
        }
      }
    }

    this.geometry = new THREE.BufferGeometry()
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3))
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uRipple: { value: reducedMotion ? 0 : 0.22 },
        uLevel: { value: level },
        uMouth: { value: waist * Math.sqrt(1 + (halfH / flare) ** 2) },
        uCut: { value: cut },
        uFlat: { value: new THREE.Color('#bfe4ff') },
        uDeep: { value: new THREE.Color('#b48cff') },
        uOpacity: { value: 0.38 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })

    this.group = new THREE.Group()
    const upper = new THREE.LineSegments(this.geometry, this.material)
    const lower = new THREE.LineSegments(this.geometry, this.material)
    lower.scale.y = -1
    this.group.add(upper, lower)
    this.segments = verts.length / 6
  }

  /** Call every frame. @param {number} t */
  update(t) {
    this.material.uniforms.uTime.value = t
  }

  dispose() {
    this.geometry.dispose()
    this.material.dispose()
  }
}
