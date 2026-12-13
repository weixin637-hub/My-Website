// @ts-check
/*
 * The admin login's black hole, drawn by one WebGL fragment shader over the
 * whole page (styled on a Gargantua-like render: a black shadow, an accretion
 * disk in violet, magenta and white-hot pink, its far side lensed over the
 * top and under the bottom, and a thin photon ring).
 *
 * It moves through one timeline, `open` (0..1):
 *   0     dormant: seen edge-on, small, hanging above the page's centre
 *   ~0.5  the view tilts toward face-on and plunges in, the swirling disk
 *         filling the screen white-hot round a deep indigo ring
 *   1     settled: a face-on magenta portal ring behind the sign-in card
 * Closing runs the same timeline backwards. On a successful sign-in the hole
 * swallows the screen (`swallow`), and it reacts while the password is
 * checked (`busy`: spins faster) and on a wrong one (`error`: flickers red).
 */

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`

const FRAG = `
precision highp float;
uniform vec2 uRes;      // buffer size, px
uniform vec2 uCenter;   // hole centre, buffer px (y up)
uniform float uRs;      // shadow radius, buffer px
uniform float uPhase;   // disk rotation clock
uniform float uElev;    // 0 = edge-on, 1 = face-on
uniform float uDisk;    // disk brightness
uniform float uHeat;    // pushes the disk toward white-hot
uniform float uPortal;  // the settled magenta rings
uniform float uError;   // red flicker, 0..1
uniform float uGain;    // overall brightness
uniform float uRoll;    // tilt of the disk on screen, radians (rises to the right at rest)
uniform float uTurb;    // how streaky the gas is: smooth and glossy at rest, swirling in the plunge
uniform float uRest;    // 1 while dormant: the idle motion (lensed stars, travelling glints) fades as it opens
uniform float uPx;      // buffer px per CSS px, so the stars are sized like the UI boxes' stars
uniform float uTime;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return v;
}

// Swirling gas at disk radius r, angle a. Two layers sheared by orbital
// speed (faster inside) and cross-faded, so the streaks never smear out.
float gas(float r, float a) {
  float w = 1.0 / pow(r, 1.5);
  float t1 = fract(uPhase / 6.0);
  float t2 = fract(uPhase / 6.0 + 0.5);
  float a1 = a + t1 * 6.0 * w * 2.2;
  float a2 = a + t2 * 6.0 * w * 2.2;
  float n1 = fbm(vec2(cos(a1), sin(a1)) * r * 1.4 + vec2(r * 2.5, 0.0));
  float n2 = fbm(vec2(cos(a2), sin(a2)) * r * 1.4 + vec2(r * 2.5, 7.3));
  float k = abs(t1 * 2.0 - 1.0);
  return mix(n1, n2, k);
}

// The disk's radial brightness: bright at the inner edge, fading far out.
float profile(float r) {
  float rIn = 1.55, rOut = 9.0;
  return smoothstep(rIn, rIn + 0.3, r) * (1.0 - smoothstep(rOut * 0.45, rOut, r)) * pow(rIn / r, 0.85);
}

// Emission of the disk at (r, a): its profile, the gas and Doppler beaming.
float diskLight(float r, float a) {
  float beam = 1.0 + 0.45 * cos(a + 0.4);
  float g = gas(r, a);
  // Bright clumps riding the orbit (faster inside), so at rest you see the
  // gas flowing along the beam, round behind the hole and out the other side.
  float clump = 0.5 + 0.5 * sin(a * 3.0 - uPhase * 2.6 / pow(r, 0.75) + r * 1.7);
  float flow = mix(1.0, 0.75 + 0.5 * clump, 0.7 * uRest) * mix(1.0, 0.8 + 0.4 * g, 0.6 * uRest);
  return profile(r) * mix(flow, 0.45 + 1.1 * g, uTurb) * beam;
}

// A sparse procedural star field, cell by cell; each star twinkles.
// The UI boxes' star tints (src/assets/stars-*.svg): white, blue-white, warm, pink.
vec3 starTint(float h) {
  if (h < 0.5) return vec3(1.0);
  if (h < 0.7) return vec3(0.86, 0.9, 1.0);
  if (h < 0.85) return vec3(1.0, 0.89, 0.78);
  return vec3(1.0, 0.83, 0.92);
}

// One layer of stars in the style of the UI boxes, at P (CSS px): one star in
// some cells of a grid cellPx wide, a share 'chance' of them lit.
//   kind 0: star dust, tiny faint dots (r 0.55..1.05)
//   kind 1: bright dots (r 1..1.3)
//   kind 2: sparkles, a soft halo, a long four-point spike, a shorter
//           diagonal one at half strength, and a bright core
// Drawn in the source plane, so lensing bends the spikes into arcs.
vec3 starLayer(vec2 P, float cellPx, float chance, float kind, float seed) {
  vec2 g = P / cellPx;
  vec2 cell = floor(g) + seed;
  float h = hash(cell);
  if (h > chance) return vec3(0.0);
  vec2 pos = (vec2(hash(cell + 3.1), hash(cell + 7.7)) * 0.6 + 0.2) * cellPx;
  vec2 dl = fract(g) * cellPx - pos;
  float len = length(dl);
  vec3 tint = starTint(hash(cell + 9.4));
  float tw = 0.75 + 0.25 * sin(uTime * (1.2 + 2.5 * hash(cell + 5.9)) + h * 50.0);
  if (kind < 0.5) {
    float r = 0.55 + 0.5 * hash(cell + 1.3);
    return tint * smoothstep(r + 0.7, r - 0.3, len) * (0.4 + 0.5 * hash(cell + 2.2));
  }
  if (kind < 1.5) {
    float r = 1.0 + 0.3 * hash(cell + 1.3);
    return tint * smoothstep(r + 0.7, r - 0.3, len) * tw;
  }
  float L = 9.0 + 4.0 * hash(cell + 1.3);
  vec2 a = abs(dl);
  vec2 dd = abs(vec2(dl.x + dl.y, dl.x - dl.y)) * 0.7071;
  float spike = pow(max(0.0, 1.0 - a.x / L), 1.5) * smoothstep(1.0, 0.0, a.y) + pow(max(0.0, 1.0 - a.y / L), 1.5) * smoothstep(1.0, 0.0, a.x);
  float diag = max(0.0, 1.0 - dd.x / 4.0) * smoothstep(0.8, 0.0, dd.y) + max(0.0, 1.0 - dd.y / 4.0) * smoothstep(0.8, 0.0, dd.x);
  float core = smoothstep(2.2, 0.6, len);
  float halo = exp(-len / 3.0) * 0.3;
  return tint * (spike + diag * 0.55 + core + halo) * tw;
}

// All three layers together, as in the boxes: lots of dust, fewer dots, a few
// sparkles. dens (0..1) thins every layer out, so the page-wide stars are sparser
// than the cluster round the hole.
vec3 starField(vec2 P, float dens) {
  // Brighter than the SVG tiles: this canvas is drawn at 3/4 resolution, which softens them.
  return starLayer(P, 22.0, 0.55 * dens, 0.0, 0.0) * 1.3
    + starLayer(P, 60.0, 0.45 * dens, 1.0, 17.0) * 1.5
    + starLayer(P, 115.0, 0.45 * dens, 2.0, 41.0) * 1.6;
}

// Colour by brightness: deep violet, magenta, hot pink, and white only at the peaks;
// the far rim of the disk leans coral, as in the reference.
vec3 ramp(float x, float r) {
  vec3 c = mix(vec3(0.32, 0.06, 0.6), vec3(0.9, 0.2, 0.88), smoothstep(0.0, 0.7, x));
  c = mix(c, vec3(1.0, 0.45, 0.85), smoothstep(0.8, 1.6, x));
  c = mix(c, vec3(1.0, 0.93, 0.97), smoothstep(1.4, 2.8, x));
  c = mix(c, vec3(1.0, 0.42, 0.45), smoothstep(4.0, 7.0, r) * 0.45);
  return c;
}

// The hot gas's own colours, by temperature: yellow-white close in, orange
// further out, deep red at the cool rim; dim gas leans red, the brightest
// still burns white.
vec3 warmRamp(float x, float r) {
  float cool = smoothstep(1.8, 6.5, r);
  vec3 c = mix(vec3(1.0, 0.82, 0.32), vec3(1.0, 0.46, 0.1), smoothstep(0.0, 0.55, cool));
  c = mix(c, vec3(0.9, 0.14, 0.1), smoothstep(0.5, 1.0, cool));
  c = mix(vec3(0.6, 0.06, 0.08), c, smoothstep(0.0, 0.8, x));
  return mix(c, vec3(1.0, 0.96, 0.88), smoothstep(1.6, 3.0, x));
}

void main() {
  vec2 p = (gl_FragCoord.xy - uCenter) / uRs;
  float cr = cos(uRoll), sr = sin(uRoll);
  p = vec2(cr * p.x + sr * p.y, -sr * p.x + cr * p.y);
  float d = length(p);
  float th = atan(p.y, p.x);
  float elev = mix(0.075, 1.5708, uElev);
  float s = max(sin(elev), mix(0.06, 0.11, uTurb));

  // The disk seen directly: screen y = disk y * sin(elev); far side (y > 0) sits above.
  vec2 q = vec2(p.x, p.y / s);
  float r = length(q);
  float a = atan(q.y, q.x);
  // At rest the edge-on disk is a thin white-hot beam.
  float direct = uDisk * diskLight(r, a) * (1.0 + 1.3 * (1.0 - uTurb));
  float isNear = step(p.y, 0.0);

  // A soft haze round the disk, as if the camera bloomed: the disk's profile
  // seen through a much thicker plane.
  vec2 qg = vec2(p.x * 0.8, p.y / (s * 3.5 + 0.25));
  float haze = uDisk * mix(0.08, 0.16, uTurb) * profile(length(qg) + 0.4);

  // The far side's light bent round the shadow: a band hugging it, thickest
  // above (and a little below) while edge-on, thinning as the view turns face-on.
  // Brightest along the top-left and bottom-right, as the reference's ring is.
  float top = 0.55 + 0.45 * smoothstep(-0.3, 1.0, sin(th + 0.5) * sign(sin(th) + 0.001));
  float bandOut = 1.2 + mix(mix(0.12 + 0.2 * top, 0.35 + 0.55 * top, uTurb), 0.3, uElev);
  float band = smoothstep(1.02, 1.1, d) * (1.0 - smoothstep(bandOut - 0.25, bandOut, d));
  float lensW = mix(0.85 + 0.6 * top, 0.45, uElev);
  float rim = 0.35 + 1.4 * exp(-(d - 1.04) * 6.0); // brightest where it hugs the shadow
  float lensed = uDisk * lensW * band * rim * diskLight(1.7 + (d - 1.05) * 2.4, th * 1.0 + 1.3);

  float shadow = 1.0 - smoothstep(0.96, 1.02, d);
  float light = (1.0 - shadow) * (lensed + haze + direct * (1.0 - isNear)) + direct * isNear;
  light *= uGain * (1.0 + uHeat * 1.4);

  // Warm patches drift through the magenta gas: orange and yellow streaks, red
  // at the cool rim; the side swinging toward us runs warmer.
  float patches = smoothstep(0.35, 0.75, noise(q * 0.55 + vec2(uPhase * 0.08, -uPhase * 0.05)));
  float warm = clamp(0.3 + 0.5 * patches + 0.25 * max(0.0, cos(a + 0.4)) + 0.25 * smoothstep(4.5, 7.5, r), 0.0, 0.88);
  // The lensed ring takes the warm side too, so gold and orange wrap round it.
  warm = mix(warm, 0.25 + 0.45 * max(0.0, cos(th + 0.4)), band * (1.0 - isNear) * 0.7);
  vec3 col = mix(ramp(light, r), warmRamp(light, r), warm) * (1.0 - exp(-light * 0.9)) * 1.7;

  // Photon ring, and the deep indigo ring that shows as the view plunges in.
  float photon = exp(-pow((d - 1.05) / 0.03, 2.0));
  col += vec3(0.85, 0.75, 1.0) * photon * (0.5 + uDisk * 0.6);

  // The glossy rim: a thick bright magenta-white ring all round the shadow.
  // A glint travels round it, as the event horizon catches the drifting camera.
  float gloss = exp(-pow((d - 1.07) / 0.07, 2.0)) * (1.0 - uElev * 0.7);
  float glint = pow(0.5 + 0.5 * cos(th - uTime * 0.7), 6.0) + 0.6 * pow(0.5 + 0.5 * cos(th + 2.6 - uTime * 0.7), 10.0);
  col += vec3(1.0, 0.7, 1.0) * gloss * uDisk * (0.7 + 0.9 * glint * uRest);

  // Stars across the whole page, denser round the hole and bent by it. Each
  // pixel shows the star field from where its light really came from (the lens
  // equation, beta = theta - E^2 / theta): far out they sit where they are; near
  // the Einstein radius E they are stretched into long arcs and brightened;
  // inside it a squeezed, mirrored second image hugs the shadow. The spin of
  // the hole drags space round with it, so close in the arcs also twist into a
  // spiral. Everything drifts slowly, so stars visibly bend as they pass.
  float starsOn = clamp(1.0 - uHeat * 1.6, 0.0, 1.0);
  if (starsOn > 0.0 && d > 1.0) {
    float E = 2.7;
    float e2 = E * E / (d * d);
    vec2 src = p * (1.0 - e2);
    float twist = 2.2 / (d * d) + 0.35 * sin(uTime * 0.2) / d; // frame dragging
    float ct = cos(twist), st = sin(twist);
    src = vec2(ct * src.x - st * src.y, st * src.x + ct * src.y);
    float mag = min(3.5, 1.0 / max(abs(1.0 - e2 * e2), 0.12)); // lensing brightens what it stretches
    vec2 P = src * uRs / uPx + vec2(uTime * 6.0, uTime * 1.5);
    float dPx = d * uRs / uPx;
    float dens = mix(0.5, 1.0, smoothstep(560.0, 160.0, dPx)); // a denser cluster ~500 px round the hole
    float edge = smoothstep(1.0, 1.06, d);
    float behindDisk = exp(-light * 2.5); // they sit behind the glowing gas, so it hides them
    col += starField(P, dens) * mag * edge * starsOn * behindDisk * (1.0 - shadow);
  }

  // The secondary image: a thin arc inside the shadow's edge, sweeping in from
  // the upper right and the lower left, which gives the S-shaped crossing.
  float arcR = 0.9 - 0.25 * abs(cos(th));
  float inner = exp(-pow((d - arcR) / 0.035, 2.0)) * shadow;
  float sweep = pow(max(0.0, sin(th + 0.35)), 3.0) * step(0.0, p.x) + pow(max(0.0, -sin(th + 0.35)), 3.0) * step(p.x, 0.0) * 0.8;
  col += vec3(1.0, 0.75, 0.95) * inner * sweep * uDisk * (1.0 - uElev) * 1.4;
  float indigo = exp(-pow((d - 1.42) / 0.2, 2.0)) * uHeat;
  col = mix(col, vec3(0.25, 0.15, 0.85) * 1.4, clamp(indigo * 0.8, 0.0, 0.85));

  // The settled portal: two glowing magenta rings and a soft halo.
  float pr = exp(-pow((d - 1.12) / 0.05, 2.0)) + 0.8 * exp(-pow((d - 1.42) / 0.07, 2.0));
  float halo = exp(-max(d - 1.0, 0.0) * 1.6) * (1.0 - shadow);
  float shimmer = 0.85 + 0.15 * sin(th * 6.0 + uTime * 1.3) * sin(th * 3.0 - uTime * 0.8);
  // The rings shade round from magenta to orange-gold, and the halo glows red.
  float ringWarm = 0.5 + 0.5 * sin(th + uTime * 0.25);
  vec3 ringCol = mix(vec3(0.95, 0.35, 0.95), vec3(1.0, 0.55, 0.2), ringWarm * 0.6);
  float innerRing = exp(-pow((d - 1.12) / 0.05, 2.0));
  col += uPortal * (ringCol * (pr - innerRing) * 1.6 * shimmer
    + mix(vec3(1.0, 0.72, 0.3), vec3(0.95, 0.35, 0.95), ringWarm * 0.5) * innerRing * 1.6 * shimmer
    + mix(vec3(0.55, 0.18, 0.75), vec3(0.7, 0.16, 0.12), 0.45) * halo * 0.35);

  // A soft bloom round the whole hole: violet, with a warm red-orange core.
  float bloom = exp(-max(d - 1.0, 0.0) * 0.9) * (uDisk + uPortal) * (1.0 - shadow);
  col += vec3(0.35, 0.1, 0.5) * bloom * 0.12;
  col += vec3(0.7, 0.22, 0.06) * exp(-max(d - 1.0, 0.0) * 2.2) * (uDisk + uPortal) * (1.0 - shadow) * 0.14;

  if (uError > 0.0) {
    float f = 0.55 + 0.45 * sin(uTime * 40.0) * sin(uTime * 7.0);
    col = mix(col, vec3(1.0, 0.22, 0.3) * (0.4 + max(max(col.r, col.g), col.b)), uError * 0.75);
    col *= mix(1.0, f, uError);
  }

  col = col / (1.0 + col * 0.25); // soft tone map, keeps the white-hot core from clipping flat
  float alpha = clamp(max(max(col.r, col.g), col.b) * 1.2, 0.0, 1.0);
  alpha = max(alpha, shadow * smoothstep(0.0, 0.2, uDisk + uPortal + 0.2));
  gl_FragColor = vec4(col, alpha);
}
`

/** @typedef {'idle' | 'busy' | 'error' | 'success'} HoleMood */

const ease = (/** @type {number} */ x) => x * x * (3 - 2 * x)
const clamp01 = (/** @type {number} */ x) => Math.max(0, Math.min(1, x))
/** 0 before a, 1 after b, eased between. */
const span = (/** @type {number} */ x, /** @type {number} */ a, /** @type {number} */ b) => ease(clamp01((x - a) / (b - a)))
const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t

const OPEN_SECONDS = 2.6
/**
 * The idle loop: the camera swings over the disk so its rings open out toward
 * face-on, holds, and swings back to the thin edge-on line. Seconds per phase.
 */
const IDLE = { closed: 3.5, opening: 3, open: 2.5, closing: 3 }
const IDLE_PERIOD = IDLE.closed + IDLE.opening + IDLE.open + IDLE.closing
const IDLE_OPEN_ELEV = 0.62 // how far toward face-on (0..1) the rings open

/** 0 while closed, easing to 1 while open, along the idle loop. @param {number} t seconds */
function idleOpenness(t) {
  let x = ((t % IDLE_PERIOD) + IDLE_PERIOD) % IDLE_PERIOD
  if ((x -= IDLE.closed) < 0) return 0
  if (x < IDLE.opening) return ease(x / IDLE.opening)
  if ((x -= IDLE.opening) < IDLE.open) return 1
  x -= IDLE.open
  return 1 - ease(x / IDLE.closing)
}
const CLOSE_SECONDS = 1.4
const SWALLOW_SECONDS = 1.1
const RENDER_SCALE = 0.75 // of CSS px: the glow hides the softness and it halves the work

export class BlackHoleScene {
  /**
   * @param {HTMLCanvasElement} canvas  fixed over the whole viewport
   * @param {{ reducedMotion?: boolean, anchor: () => { dormant: { x: number, y: number }, open: { x: number, y: number } } }} opts
   *   `anchor` returns, in CSS px of the viewport, where the hole hangs while
   *   dormant and where the portal settles (behind the card).
   */
  constructor(canvas, { reducedMotion = false, anchor }) {
    this.canvas = canvas
    this.anchor = anchor
    this.reducedMotion = reducedMotion
    const gl = /** @type {WebGLRenderingContext | null} */ (
      canvas.getContext('webgl', { premultipliedAlpha: false, alpha: true, antialias: false })
    )
    if (!gl) throw new Error('WebGL is not available')
    this.gl = gl
    this.program = this.build()
    this.u = /** @type {Record<string, WebGLUniformLocation | null>} */ ({})
    for (const name of ['uRes', 'uCenter', 'uRs', 'uPhase', 'uElev', 'uDisk', 'uHeat', 'uPortal', 'uError', 'uGain', 'uRoll', 'uTurb', 'uRest', 'uPx', 'uTime'])
      this.u[name] = gl.getUniformLocation(this.program, name)

    this.open = 0 // timeline position
    this.openTarget = 0
    this.swallow = 0
    this.swallowing = false
    this.pull = 0 // px the hole is dragged down
    this.spin = 1 // eased toward spinTarget
    this.spinTarget = 1
    this.error = 0
    this.phase = 0
    this.time = 0
    this.last = 0
    this.raf = 0
    this.running = false
    this.w = 0
    this.h = 0
    this.scale = 1
    this.frame = this.frame.bind(this)
  }

  build() {
    const { gl } = this
    const shader = (/** @type {number} */ type, /** @type {string} */ src) => {
      const s = /** @type {WebGLShader} */ (gl.createShader(type))
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader failed')
      return s
    }
    const program = /** @type {WebGLProgram} */ (gl.createProgram())
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERT))
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'link failed')
    gl.useProgram(program)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(program, 'aPos')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    return program
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect()
    this.w = rect.width
    this.h = rect.height
    const scale = Math.min(window.devicePixelRatio || 1, 1.5) * RENDER_SCALE
    this.scale = scale
    this.canvas.width = Math.max(1, Math.round(rect.width * scale))
    this.canvas.height = Math.max(1, Math.round(rect.height * scale))
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    this.draw()
  }

  /** @param {boolean} on */
  setRunning(on) {
    if (on === this.running) return
    this.running = on
    if (on) {
      this.last = performance.now()
      this.raf = requestAnimationFrame(this.frame)
    } else cancelAnimationFrame(this.raf)
  }

  /** Open the portal (true) or collapse it back to the dormant hole. @param {boolean} on */
  setOpen(on) {
    this.openTarget = on ? 1 : 0
    if (this.reducedMotion) this.open = this.openTarget
    this.draw()
  }

  /**
   * Hold the timeline at `v` (0..1) while a finger or mouse drags it; a later
   * `setOpen` carries on from there.
   * @param {number} v
   */
  scrub(v) {
    this.open = this.openTarget = Math.max(0, Math.min(1, v))
    if (!this.running) this.draw()
  }

  /** Jump straight to a state, with no animation. @param {boolean} on */
  snap(on) {
    this.open = this.openTarget = on ? 1 : 0
    this.draw()
  }

  /** How far (CSS px) the hole is being dragged down. @param {number} px */
  setPull(px) {
    this.pull = Math.max(0, px)
    if (!this.running) this.draw()
  }

  /** @param {HoleMood} mood */
  setMood(mood) {
    this.spinTarget = mood === 'busy' ? 3.5 : 1
    if (mood === 'error') this.error = 1
    if (mood === 'success') {
      this.swallowing = true
      if (this.reducedMotion) this.swallow = 1
    }
  }

  /** @param {number} now */
  frame(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    this.time += dt * (this.reducedMotion ? 0.3 : 1)
    if (this.open < this.openTarget) this.open = Math.min(this.openTarget, this.open + dt / OPEN_SECONDS)
    else if (this.open > this.openTarget) this.open = Math.max(this.openTarget, this.open - dt / CLOSE_SECONDS)
    if (this.swallowing) this.swallow = Math.min(1, this.swallow + dt / SWALLOW_SECONDS)
    this.spin += (this.spinTarget - this.spin) * Math.min(1, dt * 3)
    this.error = Math.max(0, this.error - dt)
    // The disk turns faster while the view plunges through it.
    const plunge = Math.sin(Math.PI * clamp01(this.open)) ** 2
    this.phase += dt * (this.reducedMotion ? 0.3 : 1) * this.spin * (1 + plunge * 2.5)
    this.draw()
    if (this.running) this.raf = requestAnimationFrame(this.frame)
  }

  draw() {
    const { gl, u, w, h } = this
    if (!w || !h) return
    const scale = this.scale || 1
    const k = this.open
    const { dormant, open } = this.anchor()
    const base = Math.min(w, h)

    // Where the hole is, and how big its shadow looks, along the timeline.
    const travel = span(k, 0.25, 0.85)
    let x = lerp(dormant.x, open.x, travel)
    let y = lerp(dormant.y + this.pull, open.y, travel)
    const rsDormant = base * 0.055 * (1 + this.pull / 400)
    const rsPlunge = Math.max(w, h) * 0.15
    const rsOpen = Math.min(Math.max(base * 0.3, w * 0.36), 260) // the outer ring frames the card, phones included
    let rs =
      k < 0.5 ? lerp(rsDormant, rsPlunge, span(k, 0.05, 0.5)) : lerp(rsPlunge, rsOpen, span(k, 0.5, 0.95))
    // At rest the camera drifts slowly, as if orbiting: the tilt and the view angle sway.
    const rest = 1 - span(k, 0, 0.15)
    const t = this.time
    const sway = rest * (this.reducedMotion ? 0 : 1)
    // The rings open and close on the idle loop (it starts closed).
    const idle = sway * idleOpenness(t)
    const elev =
      span(k, 0.08, 0.6) * 0.92 +
      this.pull / 900 +
      sway * 0.035 * (0.5 + 0.5 * Math.sin(t * 0.27)) +
      idle * IDLE_OPEN_ELEV
    const disk = lerp(1, 0.18, span(k, 0.6, 1)) * (1 + 0.6 * Math.sin(Math.PI * span(k, 0.15, 0.7)))
    const heat = Math.sin(Math.PI * span(k, 0.2, 0.8)) * 0.55 + this.pull / 300
    let portal = span(k, 0.7, 1)

    // Success: the hole swells until its shadow fills the screen.
    if (this.swallow > 0) {
      const sw = ease(this.swallow)
      rs = lerp(rs, Math.hypot(w, h) * 1.2, sw ** 2)
      portal = Math.max(portal, 1 - sw * 0.5)
      x = lerp(x, w / 2, sw)
      y = lerp(y, h / 2, sw)
    }

    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height)
    gl.uniform2f(u.uCenter, x * scale, (h - y) * scale)
    gl.uniform1f(u.uRs, rs * scale)
    gl.uniform1f(u.uPhase, this.phase)
    gl.uniform1f(u.uElev, Math.min(1, elev))
    gl.uniform1f(u.uDisk, disk * (1 - idle * 0.4)) // dimmer face-on, so the rings stay readable
    gl.uniform1f(u.uHeat, heat)
    gl.uniform1f(u.uPortal, portal)
    gl.uniform1f(u.uError, this.error)
    gl.uniform1f(u.uGain, lerp(2.1, 1.5, span(k, 0.6, 1)))
    // Tilted while edge-on; it levels out a little as the rings open.
    gl.uniform1f(u.uRoll, lerp(0.33, 0, span(k, 0.05, 0.45)) * (1 - idle * 0.45) + sway * 0.05 * Math.sin(t * 0.35))
    gl.uniform1f(u.uRest, rest)
    gl.uniform1f(u.uPx, scale)
    // Seen more from above, the disk's swirling gas shows.
    gl.uniform1f(u.uTurb, Math.max(span(k, 0.08, 0.35), this.pull / 200, idle * 0.55))
    gl.uniform1f(u.uTime, this.time)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  dispose() {
    this.setRunning(false)
    // Free the program but keep the context: React may mount the same canvas
    // again (development's double mount), and a lost context can't be reused.
    this.gl.deleteProgram(this.program)
  }
}
