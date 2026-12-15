import * as THREE from 'three'
import { HOOPS } from './megaRings'

/*
 * The giant machine on the Skills page bends the space around it, like the black
 * hole on the owner login page: stars near the hoops are stretched into arcs,
 * brightened and dragged round, and the supernova's own light bends wherever a
 * hoop passes in front of it.
 *
 * How it's drawn, every frame:
 *  1. the stars, into a picture of their own;
 *  2. the supernova with its lines and fire rings, into another;
 *  3. a "field": how far each hoop bends the light passing close to it;
 *  4. on screen: both pictures seen through the lens, then (sharp, on top) the
 *     machine itself and everything else in the scene.
 *
 * Two lenses add up. Each hoop's whole disk is one, shaped like the ellipse you
 * see it as, so the arcs wrap round the machine and follow it as it turns. And
 * each hoop's belt is one (the field), which is what bends the supernova.
 */

/** Which picture an object belongs to (three.js camera layers); 0 = straight to the screen. */
const SKY = 1
const GALAXY = 2
const FIELD = 3

const TUBE = 5.5 // how far from a hoop's belt its own lens reaches
const BASE_COLOR = new THREE.Vector3(4, 2, 1).divideScalar(255) // the scene's background

const fieldVertex = /* glsl */ `
varying vec3 vLocal;
varying vec3 vWorld;
void main() {
  vLocal = position;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

// A fat tube round the hoop: for the ray through this pixel, how close it passes to
// the hoop's belt and on which side give the bend. Fades to nothing at the tube's edge.
const fieldFragment = /* glsl */ `
uniform float uTime;
uniform float uRadius;
uniform float uBend;
uniform float uDrag;
uniform float uShine;
uniform mat4 uProjection;
uniform mat3 uModelRotation;
varying vec3 vLocal;
varying vec3 vWorld;
void main() {
  vec3 ray = vWorld - cameraPosition;
  float dist = length(ray);
  ray /= dist;
  float angle = atan(vLocal.y, vLocal.x);
  vec3 middle = vec3(cos(angle), sin(angle), 0.0) * uRadius; // nearest point of the belt
  vec3 along = uModelRotation * vec3(-sin(angle), cos(angle), 0.0);
  vec3 side = cross(along, ray);
  float across = length(side); // 0 where the belt points straight at the camera
  side /= max(across, 0.001);
  float b = dot(uModelRotation * (vLocal - middle), side); // how far off the belt the ray passes
  float window = max(0.0, 1.0 - (b * b) / ${(TUBE * TUBE).toFixed(2)});
  window *= window * smoothstep(0.05, 0.4, across);
  // Even at rest, swells travel round the hoop, so the space keeps moving.
  float swell = 1.0 + 0.35 * sin(angle * 4.0 - uTime * 0.9) + 0.15 * sin(angle * 7.0 + uTime * 0.6);
  vec3 bend = -side * uBend * swell * b / (b * b + 1.6) * window;
  // Looking the light's way back, so a minus shows the stars carried along with the hoop.
  bend -= (along - dot(along, ray) * ray) * uDrag * window;
  float depth = -(viewMatrix * vec4(vWorld, 1.0)).z;
  vec2 shift = (viewMatrix * vec4(bend, 0.0)).xy * vec2(uProjection[0][0], uProjection[1][1]) * 0.5 / max(depth, 0.5);
  shift *= smoothstep(3.0, 13.0, dist); // no lens right in front of your nose
  // Only the parts of the hoop in front of the supernova can bend its light.
  float inFront = smoothstep(2.0, -2.0, dot(uModelRotation * middle, ray));
  gl_FragColor = vec4(shift, shift * inFront * uShine);
}
`

/** The supernova's picture, bent by the hoops in front of it. Shared with the machine's shader. */
export const LENSED_GALAXY = /* glsl */ `
uniform sampler2D uGalaxy;
uniform sampler2D uField;
vec3 lensedGalaxy(vec2 uv) {
  return texture2D(uGalaxy, uv + texture2D(uField, uv).zw).rgb;
}
`

const backdropFragment = /* glsl */ `
#define COUNT ${HOOPS.length}
uniform sampler2D uSky;
uniform vec2 uCentre;        // the machine's centre on screen (uv)
uniform float uAspect;
uniform float uUnit;         // one scene unit at that distance, in screen heights
uniform vec3 uHoops[COUNT];  // each hoop's tilt on screen (xy) and its pull (z)
uniform float uRadii[COUNT];
uniform float uTwist;
uniform vec3 uBase;
varying vec2 vUv;
${LENSED_GALAXY}
void main() {
  // The login page's lens, beta = theta - E^2 / theta, with one mass per hoop. Its
  // distance is measured along the hoop's own ellipse, so the arcs take its shape.
  vec2 p = (vUv - uCentre) * vec2(uAspect, 1.0) / uUnit;
  float pull = 0.0;
  for (int i = 0; i < COUNT; i++) {
    vec2 axis = uHoops[i].xy;         // the hoop's axis as seen on screen: 0 = face-on, 1 = edge-on
    float edge = min(length(axis), 1.0);
    vec2 dir = edge > 0.001 ? axis / edge : vec2(0.0);
    float squash = max(sqrt(1.0 - edge * edge), 0.5);
    float out1 = dot(p, dir) / squash;
    float out2 = dot(p, vec2(-dir.y, dir.x));
    float E2 = uRadii[i] * uRadii[i];
    pull += uHoops[i].z * E2 / (out1 * out1 + out2 * out2 + E2 * 0.8);
  }
  float twist = uTwist * min(pull * pull, 1.6);
  float c = cos(twist), s = sin(twist);
  vec2 source = mat2(c, s, -s, c) * (p * (1.0 - pull));
  vec2 from = uCentre + source * uUnit / vec2(uAspect, 1.0) + texture2D(uField, vUv).xy;

  // What the lens stretches, it also brightens.
  vec2 dx = dFdx(from) / dFdx(vUv.x), dy = dFdy(from) / dFdy(vUv.y);
  float stretch = abs(dx.x * dy.y - dx.y * dy.x);
  float bright = clamp(1.0 / max(stretch, 0.1), 1.0, 2.6);

  gl_FragColor = vec4(uBase + texture2D(uSky, from).rgb * bright + lensedGalaxy(vUv), 1.0);
}
`

export class SpaceLens {
  /** Whether this device can draw the lens. @param {THREE.WebGLRenderer} renderer */
  static supported(renderer) {
    return renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
  }

  /**
   * @param {object} o
   * @param {THREE.WebGLRenderer} o.renderer
   * @param {THREE.Scene} o.scene
   * @param {import('./megaRings').MegaRings} o.machine
   * @param {THREE.Object3D[]} o.sky     Drawn bent by every hoop.
   * @param {THREE.Object3D[]} o.galaxy  Drawn bent only by the hoops in front of it.
   */
  constructor({ renderer, scene, machine, sky, galaxy }) {
    this.renderer = renderer
    this.scene = scene
    this.machine = machine
    for (const object of sky) object.traverse((o) => o.layers.set(SKY))
    for (const object of galaxy) object.traverse((o) => o.layers.set(GALAXY))

    const target = (type, wrap) =>
      new THREE.WebGLRenderTarget(1, 1, { type, wrapS: wrap, wrapT: wrap, depthBuffer: false })
    // Light bent in from beyond the screen's edge is a mirror image: stars look the same either way.
    this.skyTarget = target(THREE.UnsignedByteType, THREE.MirroredRepeatWrapping)
    this.galaxyTarget = target(THREE.UnsignedByteType, THREE.ClampToEdgeWrapping)
    this.fieldTarget = target(THREE.HalfFloatType, THREE.ClampToEdgeWrapping)

    this.fields = machine.hoops.map(({ mesh }, i) => {
      const material = new THREE.ShaderMaterial({
        vertexShader: fieldVertex,
        fragmentShader: fieldFragment,
        uniforms: {
          uTime: { value: 0 },
          uRadius: { value: HOOPS[i] },
          uBend: { value: 0 },
          uDrag: { value: 0 },
          uShine: { value: 0 }, // how much of the bend the supernova gets
          uProjection: { value: new THREE.Matrix4() },
          uModelRotation: { value: new THREE.Matrix3() },
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      })
      const tube = new THREE.Mesh(new THREE.TorusGeometry(HOOPS[i], TUBE, 24, 128), material)
      tube.layers.set(FIELD)
      mesh.add(tube)
      return tube
    })

    this.uniforms = {
      uSky: { value: this.skyTarget.texture },
      uGalaxy: { value: this.galaxyTarget.texture },
      uField: { value: this.fieldTarget.texture },
      uCentre: { value: new THREE.Vector2(0.5, 0.5) },
      uAspect: { value: 1 },
      uUnit: { value: 1 },
      uHoops: { value: HOOPS.map(() => new THREE.Vector3()) },
      uRadii: { value: HOOPS.slice() },
      uTwist: { value: 0 },
      uBase: { value: BASE_COLOR },
    }
    this.backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: backdropFragment,
        uniforms: this.uniforms,
        depthTest: false,
        depthWrite: false,
      }),
    )
    this.backdrop.frustumCulled = false
    this.backdrop.renderOrder = -10
    scene.add(this.backdrop)

    this.size = new THREE.Vector2()
    this.centre = new THREE.Vector3()
    this.axis = new THREE.Vector3()
    this.toViewer = new THREE.Vector3()
    this.resize()
    machine.showThrough(this.galaxyTarget.texture, this.fieldTarget.texture, this.size)
  }

  /** Call when the renderer's size changes. */
  resize() {
    const { x, y } = this.renderer.getDrawingBufferSize(this.size)
    this.skyTarget.setSize(x, y)
    this.galaxyTarget.setSize(x, y)
    // The bend changes smoothly from pixel to pixel, so a small picture of it is enough.
    this.fieldTarget.setSize(Math.ceil(x / 3), Math.ceil(y / 3))
    this.uniforms.uAspect.value = x / y
  }

  /** Draw one frame. @param {THREE.PerspectiveCamera} camera @param {number} t */
  render(camera, t) {
    const { renderer, scene, machine, uniforms } = this
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()

    const view = this.centre.set(0, 0, 0).applyMatrix4(camera.matrixWorldInverse)
    const depth = Math.max(-view.z, 0.5)
    // From inside the machine there's no "around it": the big lens fades as you fly in.
    const big = machine.presence * THREE.MathUtils.smoothstep(view.length(), 13, 27) * THREE.MathUtils.smoothstep(-view.z, 4, 14)
    uniforms.uUnit.value = (camera.projectionMatrix.elements[5] * 0.5) / depth
    this.toViewer.copy(view).negate().normalize()
    let swirl = 0
    this.centre.applyMatrix4(camera.projectionMatrix)
    uniforms.uCentre.value.set(this.centre.x * 0.5 + 0.5, this.centre.y * 0.5 + 0.5)

    machine.hoops.forEach((hoop, i) => {
      this.axis.set(0, 0, 1).transformDirection(hoop.mesh.matrixWorld).transformDirection(camera.matrixWorldInverse)
      uniforms.uHoops.value[i].set(this.axis.x, this.axis.y, (big * hoop.pull * 2.1) / HOOPS.length)
      // A hoop's swirl depends on which side of it you see: anticlockwise from the side
      // its axis points to, clockwise from behind, and none edge-on.
      swirl += (Math.abs(hoop.drag) * this.axis.dot(this.toViewer)) / HOOPS.length
      const u = this.fields[i].material.uniforms
      u.uTime.value = t
      u.uBend.value = 1.5 * hoop.pull * machine.presence
      u.uDrag.value = 0.35 * hoop.drag * machine.presence
      // Gentle on the supernova while at rest, so the skills stay on their fire rings.
      u.uShine.value = THREE.MathUtils.clamp(0.4 + (hoop.pull - 1) * 2, 0.3, 1)
      u.uProjection.value.copy(camera.projectionMatrix)
      u.uModelRotation.value.setFromMatrix4(hoop.mesh.matrixWorld)
    })

    uniforms.uTwist.value = -0.8 * swirl // minus, as in the field's drag

    const clear = renderer.getClearColor(new THREE.Color())
    const alpha = renderer.getClearAlpha()
    renderer.setClearColor(0x000000, 0)
    const pass = (layer, target) => {
      camera.layers.set(layer)
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
    }
    pass(SKY, this.skyTarget)
    pass(GALAXY, this.galaxyTarget)
    pass(FIELD, this.fieldTarget)
    renderer.setClearColor(clear, alpha)
    pass(0, null)
  }

  dispose() {
    for (const target of [this.skyTarget, this.galaxyTarget, this.fieldTarget]) target.dispose()
    for (const mesh of [this.backdrop, ...this.fields]) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }
}
