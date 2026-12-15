import * as THREE from 'three'

/*
 * The giant machine that surrounds the Skills page's supernova: five nested
 * hoops of dark metal, each a belt of armour plates between two light strips,
 * studded with small machinery, orange units and big grey hubs with lit
 * windows. Everything is plain boxes placed and coloured in code.
 *
 * Its motion, over and over (after the arcs have flown in and locked together):
 *  1. the whole set swings half a turn, from its resting tilt through face-on
 *     and edge-on back to rest, while every hoop keeps turning in place;
 *  2. the hoops split off one after another and tumble, each about its own
 *     axis like a gyroscope, with their lights turned up to white;
 *  3. they line up again and rest.
 */

/** Radius of each hoop; the gaps leave room for them to tumble inside one another. */
export const HOOPS = [14.6, 15.7, 16.8, 17.9, 19]
/** How far the machine reaches from the centre, hubs included. */
export const MEGA_REACH = HOOPS[HOOPS.length - 1] + 0.7
const WIDTH = 1.9 // of a hoop's belt, along its axis
const ARCS = 5 // pieces each hoop flies in as
const ASSEMBLY = 7.5 // seconds until every piece is in place

/** The repeating motion, in seconds. */
const SWING = 8
const TUMBLE_START = 12
const TUMBLE = 8.5
const STAGGER = 0.8
const CYCLE = TUMBLE_START + TUMBLE + STAGGER * HOOPS.length + 4

const METAL = 0
const STRIP = 1
const WINDOW = 2

const vertexShader = /* glsl */ `
uniform float uAssembled; // seconds since the pieces started flying in
attribute vec3 aColor;
attribute float aKind;
attribute float aRand;
attribute vec4 aArc; // direction it flies in from (xyz) and its delay (w)
varying vec3 vColor;
varying float vKind;
varying float vRand;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec2 vFaceUv;
varying vec2 vFaceSize;
varying float vAngle;
void main() {
  vec3 p = (instanceMatrix * vec4(position, 1.0)).xyz;
  vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec3 n = mat3(instanceMatrix) * (normal / size);
  vAngle = atan(p.y, p.x);

  // Fly in from deep space, turning into place, and stay unseen until it's time.
  float k = clamp((uAssembled - aArc.w) / 2.4, 0.0, 1.0);
  float away = pow(1.0 - k, 3.0);
  float c = cos(away * 1.4), s = sin(away * 1.4);
  p.xy = mat2(c, s, -s, c) * p.xy;
  n.xy = mat2(c, s, -s, c) * n.xy;
  p += aArc.xyz * away * 34.0;
  p *= step(0.0001, k);

  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  vNormalW = normalize(mat3(modelMatrix) * n);
  vColor = aColor;
  vKind = aKind;
  vRand = aRand;
  vFaceUv = uv;
  vec3 a = abs(normal);
  vFaceSize = a.x > 0.5 ? size.zy : (a.y > 0.5 ? size.xz : size.xy);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const fragmentShader = /* glsl */ `
#ifdef SHOW_THROUGH
uniform sampler2D uGalaxy; // the supernova's picture
uniform sampler2D uField; // and how the hoops in front of it bend it (see spaceLens.js)
uniform vec2 uScreen;
#endif
uniform float uTime;
uniform float uPower; // 0 = calm blue lights, 1 = turned up to white
varying vec3 vColor;
varying float vKind;
varying float vRand;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec2 vFaceUv;
varying vec2 vFaceSize;
varying float vAngle;
void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 col;
  if (vKind < 0.5) {
    // Lit golden by the supernova at the centre, with a cool fill from the sky.
    float sun = max(dot(N, normalize(-vWorld)), 0.0);
    float front = max(dot(N, V), 0.0);
    col = vColor * (vec3(1.0, 0.68, 0.36) * sun + vec3(0.86, 0.9, 1.0) * (0.22 + 0.14 * N.y + 0.6 * front));
    // Worn, lighter edges, so the plates read as separate pieces.
    vec2 edge = min(vFaceUv, 1.0 - vFaceUv) * vFaceSize;
    vec2 w = fwidth(vFaceUv) * vFaceSize + 0.012;
    float line = 1.0 - min(smoothstep(vec2(0.0), w * 1.6, edge).x, smoothstep(vec2(0.0), w * 1.6, edge).y);
    col *= 1.0 + 0.8 * line;
    col += vColor * uPower * 0.35;
  } else if (vKind < 1.5) {
    // Light strips: each piece a little different, with pulses running round the hoop.
    float run = pow(0.5 + 0.5 * cos(vAngle * 3.0 - uTime * 1.5), 14.0);
    float level = (0.5 + 0.5 * vRand) * (0.92 + 0.08 * sin(uTime * (2.0 + vRand * 5.0) + vRand * 40.0));
    col = mix(vColor, vec3(1.0), 0.75 * uPower) * level * (1.15 + 0.5 * uPower) + vec3(0.75, 0.9, 1.0) * run * 0.6;
  } else {
    col = vColor * (0.88 + 0.12 * sin(uTime * 1.3 + vRand * 30.0));
  }
  #ifdef SHOW_THROUGH
  // The supernova's light shines over the parts of the machine behind it.
  if (dot(vWorld, V) < 0.0) {
    vec2 uv = gl_FragCoord.xy / uScreen;
    col += texture2D(uGalaxy, uv + texture2D(uField, uv).zw).rgb;
  }
  #endif
  gl_FragColor = vec4(col, 1.0);
}
`

const rnd = (min, max) => min + Math.random() * (max - min)
const ease = (x) => {
  const k = THREE.MathUtils.clamp(x, 0, 1)
  return k * k * k * (k * (k * 6 - 15) + 10)
}

/** Every box of one hoop, lying in the XY plane around the Z axis. */
function hoopParts(radius, detail) {
  const parts = []
  const round = Math.PI * 2
  /**
   * @param {number} angle   Where on the hoop.
   * @param {[number, number, number]} size  Along the hoop, outwards, along the axis.
   * @param {number} out     Offset outwards from the hoop's radius.
   * @param {number} z       Offset along the axis.
   */
  const add = (angle, size, out, z, color, kind = METAL) => parts.push({ angle, size, out, z, color, kind })
  const grey = (v) => [v * 0.95, v, v * 1.1]

  // Armour plates, with a few gaps and some lighter ones, and ribs between them.
  const plates = Math.round((round * radius) / 1.05)
  for (let i = 0; i < plates; i++) {
    const a = (i / plates) * round
    const step = (round * radius) / plates
    if (Math.random() > 0.1) {
      add(a, [step * 0.8, rnd(0.12, 0.2), WIDTH * rnd(0.6, 0.8)], 0, 0, grey(Math.random() < 0.12 ? rnd(0.34, 0.5) : rnd(0.1, 0.2)))
    }
    add(a + (round / plates) * 0.5, [0.1, 0.26, WIDTH * 0.92], 0, 0, grey(0.27))
  }

  // Two rails at the belt's edges, each carrying a light strip; a broken third one outside.
  const pieces = Math.round((round * radius) / 0.8)
  const step = (round * radius) / pieces
  const blue = () => [rnd(0.42, 0.62), rnd(0.72, 0.88), 1]
  for (let i = 0; i < pieces; i++) {
    const a = (i / pieces) * round
    for (const side of [-1, 1]) {
      add(a, [step * 1.02, 0.3, 0.14], 0, side * WIDTH * 0.5, grey(0.17))
      if (Math.random() > 0.08) add(a, [step * 0.94, 0.08, 0.2], 0.08, side * WIDTH * 0.5, blue(), STRIP)
      if (Math.random() > 0.08) add(a, [step * 0.94, 0.08, 0.2], -0.1, side * WIDTH * 0.5, blue(), STRIP)
    }
    if (Math.random() < 0.45) add(a, [step * 0.9, 0.06, 0.07], 0.13, 0, blue(), STRIP)
  }

  // Small machinery on both faces, some of it orange.
  for (let i = Math.round(plates * 2.4 * detail); i > 0; i--) {
    const outside = Math.random() < 0.6
    const height = rnd(0.1, 0.26)
    const orange = Math.random() < 0.13
    add(
      Math.random() * round,
      [rnd(0.18, 0.75), height, rnd(0.14, 0.55)],
      (outside ? 1 : -1) * (0.08 + height / 2),
      rnd(-0.42, 0.42) * WIDTH,
      orange ? [0.95, rnd(0.42, 0.55), 0.14] : grey(rnd(0.16, 0.5)),
    )
  }

  // Big grey hubs, with lit windows on every side you can see them from.
  const hubs = 6 + Math.floor(Math.random() * 3)
  const turn = Math.random() * round
  for (let i = 0; i < hubs; i++) {
    const a = turn + ((i + rnd(-0.2, 0.2)) / hubs) * round
    const v = rnd(0.62, 0.78)
    const body = [v, v * 0.98, v * 0.95]
    const long = rnd(1.25, 1.7)
    const depth = WIDTH + 0.35
    const white = [1, 0.97, 0.9]
    add(a, [long, 0.74, depth], 0.05, 0, body)
    add(a, [long * 0.55, 0.86, depth + 0.12], 0.05, 0, body.map((c) => c * 0.8))
    const twin = Math.random() < 0.4
    for (const shift of twin ? [-0.22, 0.22] : [0]) {
      const at = a + shift / radius
      add(at, [0.3, 0.32, depth + 0.16], 0.05, 0, white, WINDOW) // shows on both ends
      add(at, [0.3, 0.9, 0.36], 0.05, 0, white, WINDOW) // shows inside and outside
    }
    if (Math.random() < 0.6) add(a + (long * 0.62) / radius, [0.3, 0.5, depth * 0.7], 0.05, 0, [0.95, 0.48, 0.14])
  }
  return parts
}

export class MegaRings {
  /** @param {{ mobile?: boolean, reducedMotion?: boolean }} [o] */
  constructor({ mobile = false, reducedMotion = false } = {}) {
    this.reducedMotion = reducedMotion
    this.group = new THREE.Group()
    this.uniforms = { uTime: { value: 0 }, uPower: { value: 0 }, uAssembled: { value: reducedMotion ? 100 : 0 } }
    this.material = new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.uniforms })
    this.hoops = HOOPS.map((radius, i) => {
      const mesh = this.buildHoop(radius, i, mobile ? 0.5 : 1)
      this.group.add(mesh)
      const a = i * 2.4 + 0.5 // each hoop tumbles about a different line across itself
      return {
        mesh,
        axis: new THREE.Vector3(Math.cos(a), Math.sin(a), 0),
        way: i % 2 ? -1 : 1,
        spin: (i % 2 ? -1 : 1) * (0.11 - i * 0.012),
        /** How strongly it bends space (1 at rest) and how hard it drags it round. */
        pull: 1,
        drag: 0,
        facing: new THREE.Vector3(),
      }
    })

    // At rest the hoops lie around the supernova's disk, tipped towards the visitor.
    this.rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(-(Math.PI / 2 - 0.18), 0.1, 0, 'YXZ'))
    this.swingAxis = new THREE.Vector3(1, 0, 0.12).normalize()
    this.qa = new THREE.Quaternion()
    this.qb = new THREE.Quaternion()
    this.zAxis = new THREE.Vector3(0, 0, 1)
    this.facing = new THREE.Vector3()
    /** For the space-bending: 0 until the arcs arrive, 1 once assembled. */
    this.presence = reducedMotion ? 1 : 0
    this.update(0)
  }

  buildHoop(radius, index, detail) {
    const parts = hoopParts(radius, detail)
    const geometry = new THREE.BoxGeometry(1, 1, 1)
    const mesh = new THREE.InstancedMesh(geometry, this.material, parts.length)
    const color = new Float32Array(parts.length * 3)
    const kind = new Float32Array(parts.length)
    const rand = new Float32Array(parts.length)
    const arc = new Float32Array(parts.length * 4)

    const cut = Math.random() * Math.PI * 2
    const arcs = Array.from({ length: ARCS }, (_, k) => {
      const a = cut + ((k + 0.5) / ARCS) * Math.PI * 2
      // The inner hoops lock together first.
      return [Math.cos(a), Math.sin(a), rnd(-1, 1), index * 0.9 + rnd(0, 1.4)]
    })

    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const z = new THREE.Vector3(0, 0, 1)
    parts.forEach((part, i) => {
      const r = radius + part.out
      q.setFromAxisAngle(z, part.angle - Math.PI / 2) // the box's Y points outwards
      m.compose(
        new THREE.Vector3(Math.cos(part.angle) * r, Math.sin(part.angle) * r, part.z),
        q,
        new THREE.Vector3(...part.size),
      )
      mesh.setMatrixAt(i, m)
      color.set(part.color, i * 3)
      kind[i] = part.kind
      rand[i] = Math.random()
      const turns = (part.angle - cut) / (Math.PI * 2)
      arc.set(arcs[Math.floor((turns - Math.floor(turns)) * ARCS) % ARCS], i * 4)
    })
    geometry.setAttribute('aColor', new THREE.InstancedBufferAttribute(color, 3))
    geometry.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 1))
    geometry.setAttribute('aRand', new THREE.InstancedBufferAttribute(rand, 1))
    geometry.setAttribute('aArc', new THREE.InstancedBufferAttribute(arc, 4))
    mesh.frustumCulled = false
    return mesh
  }

  /**
   * Let the supernova's picture shine over the parts of the machine behind it.
   * @param {THREE.Texture} galaxy @param {THREE.Texture} field
   * @param {THREE.Vector2} screen  The drawing size in pixels (kept up to date by its owner).
   */
  showThrough(galaxy, field, screen) {
    Object.assign(this.uniforms, { uGalaxy: { value: galaxy }, uField: { value: field }, uScreen: { value: screen } })
    this.material.defines.SHOW_THROUGH = ''
    this.material.needsUpdate = true
  }

  /** Call every frame. @param {number} t  Seconds since the scene started. @param {number} [dt] */
  update(t, dt = 0) {
    this.uniforms.uTime.value = t
    const moving = !this.reducedMotion
    if (moving) this.uniforms.uAssembled.value = t

    const since = moving ? Math.max(0, t - ASSEMBLY) : 0
    const round = Math.floor(since / CYCLE)
    const u = since - round * CYCLE

    // 1. The whole set swings half a turn each round (it looks the same after half a turn).
    const swing = Math.PI * (round + ease(u / SWING))
    this.group.quaternion.setFromAxisAngle(this.swingAxis, swing).multiply(this.rest)

    // 2. One after another, the hoops tumble a full turn about their own axes.
    const tumbleEnd = TUMBLE_START + TUMBLE + STAGGER * (this.hoops.length - 1)
    this.uniforms.uPower.value = ease((u - TUMBLE_START) / 2) * (1 - ease((u - tumbleEnd + 1) / 2.5))
    this.hoops.forEach((hoop, i) => {
      const tumble = moving ? ease((u - TUMBLE_START - i * STAGGER) / TUMBLE) * Math.PI * 2 * hoop.way : 0
      this.qa.setFromAxisAngle(hoop.axis, tumble)
      this.qb.setFromAxisAngle(this.zAxis, t * hoop.spin)
      hoop.mesh.quaternion.copy(this.qa).multiply(this.qb)
    })
    this.measurePull(t, dt)
  }

  /** The faster a hoop turns, the harder it bends and drags the space around it. */
  measurePull(t, dt) {
    if (this.reducedMotion) return // a steady, gentle bend
    this.presence = THREE.MathUtils.smoothstep(t, 1, ASSEMBLY)
    this.hoops.forEach((hoop, i) => {
      this.facing.set(0, 0, 1).applyQuaternion(hoop.mesh.quaternion).applyQuaternion(this.group.quaternion)
      if (dt > 0 && hoop.facing.lengthSq() > 0) {
        const speed = Math.min(1, this.facing.angleTo(hoop.facing) / dt) // radians per second
        const k = Math.min(1, dt * 4)
        // At rest it still breathes, each hoop in its own time.
        hoop.pull += (1 + 0.08 * Math.sin(t * 0.8 + i * 1.3) + 0.35 * speed - hoop.pull) * k
        hoop.drag += (Math.sign(hoop.spin) * 0.6 + speed * hoop.way * 1.6 - hoop.drag) * k
      }
      hoop.facing.copy(this.facing)
    })
  }

  dispose() {
    for (const { mesh } of this.hoops) {
      mesh.geometry.dispose()
      mesh.dispose()
    }
    this.material.dispose()
  }
}
