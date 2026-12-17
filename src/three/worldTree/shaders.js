/*
 * Shaders for the cover page's world tree and its wormhole.
 *
 * The tree grows the way the reference video's does: new wood appears white-hot,
 * cools to the tree's colour, then the trunk and big limbs go dark while the twigs
 * stay lit. Every stick knows when it grows (aBirth), so a single number, uGrow,
 * plays the whole animation on the graphics card.
 */

export const treeVertex = /* glsl */ `
attribute vec3 aStart;
attribute vec3 aEnd;
attribute vec2 aRadii;
attribute vec2 aBirth;
attribute float aFlow;
uniform float uGrow;
uniform float uTime;
varying float vBirth;
varying float vAge;
varying float vLight;
varying float vDepth;
varying float vHigh;
varying float vRim;
varying float vOut;
varying float vFlow;

void main() {
  // How much of this stick has grown so far.
  float part = clamp((uGrow - aBirth.x) / max(aBirth.y - aBirth.x, 0.0001), 0.0, 1.0);
  float along = position.y * part;
  vec3 spine = mix(aStart, aEnd, along);
  vec3 axis = normalize(aEnd - aStart + vec3(0.00001));
  vec3 u = normalize(cross(axis, abs(axis.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0)));
  vec3 v = cross(axis, u);
  float radius = mix(aRadii.x, aRadii.y, along) * step(0.0001, part);
  vec3 side = u * position.x + v * position.z;
  // Each stick starts a little inside the one before, so bends have no gaps.
  spine -= axis * aRadii.x * 0.45 * (1.0 - position.y);
  vec3 p = spine + side * radius;

  vBirth = mix(aBirth.x, aBirth.y, along);
  // The twigs stir in a slow breeze; the trunk stays put.
  float give = vBirth * vBirth * 0.016;
  p.x += sin(uTime * 0.7 + p.y * 1.6 + p.z) * give;
  p.y += sin(uTime * 0.9 + p.x * 2.1) * give * 0.6;

  vAge = uGrow - vBirth;
  vec3 n = normalize(normalMatrix * mix(side, axis * (position.y - 0.5) * 2.0, abs(normal.y)));
  vLight = 0.72 + 0.28 * dot(n, normalize(vec3(-0.4, 0.8, 0.5)));
  vRim = 1.0 - abs(n.z);
  vFlow = aFlow;
  // How far out it is, 0..1: from the heart of the crown to its edge. Roots and the
  // stray branch go by how far along they are.
  float crown = length((p.xy - vec2(0.0, 1.22)) / vec2(1.24, 1.08)) * 0.86 + vBirth * 0.14;
  vOut = p.y > 0.0 && aFlow < 0.5 ? min(crown, vBirth * 1.15) : vBirth;
  vDepth = smoothstep(-1.1, 0.5, p.z);
  vHigh = clamp(p.y / 2.4, 0.0, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`

export const treeFragment = /* glsl */ `
uniform vec3 uMain;   // the tree's colour
uniform vec3 uSecond; // the colour it turns toward the top
uniform vec3 uHot;    // brand-new wood
uniform vec3 uBark;   // the cooled trunk
varying float vBirth;
varying float vAge;
varying float vLight;
varying float vDepth;
varying float vHigh;
varying float vRim;
varying float vOut;
varying float vFlow;
uniform float uTime;
uniform float uGrow;

void main() {
  vec3 lit = mix(uMain, uSecond, smoothstep(0.25, 0.95, vHigh));
  // Where it ends up: almost black at the heart, then deep amber, then bright at the tips.
  vec3 rest = mix(uBark, uMain * uMain * 0.2, smoothstep(0.4, 0.74, vOut));
  rest = mix(rest, lit * 0.9, smoothstep(0.6, 0.94, vOut));
  rest = mix(rest, mix(lit, uHot, 0.22), smoothstep(0.86, 1.06, vOut));
  // A thin edge of light keeps the dark limbs clear of the night.
  rest += lit * vRim * vRim * vRim * 0.07 * (1.0 - smoothstep(0.5, 0.85, vOut));
  // Light running along the stray branch and into the wormhole.
  float pulse = fract(vBirth * 2.2 - uTime * 0.32);
  rest += uMain * vec3(1.0, 1.25, 1.0) * vFlow * smoothstep(0.35, 0.9, vBirth) * smoothstep(0.5, 0.78, pulse) * smoothstep(1.0, 0.8, pulse) * 0.6;
  float age = max(vAge, 0.0);
  // New wood's heat, gone entirely once the tree has settled.
  float heat = 1.0 - smoothstep(1.05, 1.42, uGrow);
  vec3 c = mix(rest, lit, exp(-age * 4.2) * heat);
  c = mix(c, uHot, exp(-age * 9.0) * heat);
  // Shade toward the tree's own deep colour, so yellow twigs turn amber, not olive.
  // The stray branch goes dark past the wormhole's edge: swallowed.
  c *= 1.0 - vFlow * smoothstep(0.86, 0.955, vBirth);
  float shade = vLight * mix(0.45, 1.1, vDepth);
  c = mix(c * uMain, c, clamp(shade * 1.15 - 0.1, 0.0, 1.0)) * mix(0.6, 1.08, shade);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}
`

/* ---------- the wormhole ---------- */

export const diskVertex = /* glsl */ `
attribute float aPhase; // where along its spiral path it starts
attribute float aArm;   // its angle on the disc
attribute float aSpread;
attribute float aRand;
attribute float aOnArm;
uniform float uTime;
uniform float uRadius;
uniform float uHole;
uniform float uSize;
uniform float uOpen;
varying vec3 vColor;
varying float vAlpha;

void main() {
  // Falling in: from the rim to the hole along a spiral, over and over.
  float fall = fract(aPhase + uTime * 0.035);
  float r = uRadius * pow(uHole / uRadius, fall);
  float f = r / uRadius;
  float a = aArm + log(f) * 1.55 - uTime * 0.32 + aSpread * mix(0.25, 1.0, f);
  r *= uOpen;
  vec3 p = vec3(cos(a) * r, sin(a) * r, (aRand - 0.5) * 0.02);

  // Yellow at the hole, orange, red, then pale and blue at the rim.
  vec3 c = mix(vec3(1.0, 0.6, 0.12), vec3(1.0, 0.2, 0.02), smoothstep(0.1, 0.3, f));
  c = mix(c, vec3(0.8, 0.09, 0.02), smoothstep(0.3, 0.62, f));
  c = mix(c, vec3(1.0, 0.5, 0.3), smoothstep(0.25, 0.5, f) * aOnArm);
  c = mix(c, vec3(0.85, 0.75, 0.8), smoothstep(0.5, 0.75, f) * aOnArm);
  c = mix(c, vec3(0.13, 0.28, 1.0), smoothstep(0.8, 0.98, f));
  vColor = c;
  vAlpha = (aOnArm > 0.5 ? mix(0.35, 1.0, smoothstep(0.15, 0.6, f)) : mix(0.7, 0.34, smoothstep(0.2, 0.85, f))) * (0.45 + 0.55 * aRand);
  vAlpha *= smoothstep(1.0, 0.86, f);
  vAlpha *= smoothstep(0.0, 0.06, fall);

  vec4 view = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = uSize * (0.6 + 0.8 * aRand) * (aOnArm > 0.5 ? 1.05 : 1.0) / -view.z;
}
`

export const diskFragment = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.15, d) * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor, a);
  #include <colorspace_fragment>
}
`

export const wallVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

/*
 * The wall the wormhole is stuck to: dark broken stone, seen only where the
 * wormhole lights it, with glowing cracks running out from the hole.
 */
export const wallFragment = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform float uOpen;
uniform float uHole; // the hole's radius, as a share of this square's half-width
uniform float uDisk; // the disc's radius, likewise

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}
// Distance to the nearest stone's edge (x), and a random number for the stone (y).
vec2 stones(vec2 x) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  vec2 mg, mr;
  float best = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 r = g + hash2(n + g) - f;
    float d = dot(r, r);
    if (d < best) { best = d; mr = r; mg = g; }
  }
  float edge = 8.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 g = mg + vec2(float(i), float(j));
    vec2 r = g + hash2(n + g) - f;
    if (dot(mr - r, mr - r) > 0.00001) edge = min(edge, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  return vec2(edge, hash2(n + mg).x);
}

void main() {
  float d = length(vUv);
  // Stones are small and shattered near the hole, larger further out.
  vec2 dir = vUv / max(d, 0.001);
  vec2 s = stones(dir * pow(d, 0.72) * 4.6 + 3.7);
  float light = exp(-max(d - uDisk * 0.5, 0.0) * 2.7) * uOpen;
  float bevel = smoothstep(0.0, 0.14, s.x);
  vec3 stone = mix(vec3(0.06, 0.05, 0.055), vec3(0.2, 0.13, 0.1), s.y) * (0.3 + 0.7 * bevel);
  vec3 c = stone * mix(vec3(0.35, 0.45, 0.8), vec3(1.5, 0.7, 0.3), light) * (0.3 + 1.6 * light);
  // Light leaking through the cracks, pulsing outward.
  float crack = 1.0 - smoothstep(0.0, 0.05, s.x);
  float pulse = 0.75 + 0.25 * sin(uTime * 1.6 - d * 9.0);
  c += vec3(1.0, 0.2, 0.02) * crack * light * pulse;

  // The hole itself: black, with a hot lip.
  float edgeAt = uHole * uOpen;
  float inHole = 1.0 - smoothstep(edgeAt * 0.92, edgeAt, d);
  c = mix(c, vec3(0.0), inHole);
  float off = (d - edgeAt) / (uHole * 0.28);
  c += vec3(1.0, 0.42, 0.08) * exp(-off * off) * (1.0 - inHole) * 0.9 * uOpen;
  // A soft fire behind the disc.
  c += vec3(0.75, 0.1, 0.01) * exp(-d / uDisk * 2.6) * 0.75 * (1.0 - inHole) * uOpen;

  // Breaks off unevenly, stone by stone, rather than in a neat circle.
  float rim = smoothstep(0.98, 0.5, d + (s.y - 0.5) * 0.34);
  float a = max(rim * 0.94, inHole) * smoothstep(0.0, 0.25, uOpen);
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}
`

/* ---------- sparks drifting off the tree ---------- */

export const sparkVertex = /* glsl */ `
attribute float aRand;
uniform float uTime;
uniform float uSize;
varying float vA;
void main() {
  float life = fract(aRand + uTime * (0.03 + 0.03 * fract(aRand * 7.0)));
  vec3 p = position;
  p.y -= life * 0.9;
  p.x += sin(uTime * 0.5 + aRand * 40.0) * 0.12 + life * 0.15;
  vA = smoothstep(0.0, 0.15, life) * smoothstep(1.0, 0.6, life);
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = uSize * (0.6 + fract(aRand * 13.0)) / -view.z;
}
`

export const sparkFragment = /* glsl */ `
uniform vec3 uHot;
uniform float uFade;
varying float vA;
void main() {
  float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)) * vA * uFade * 0.9;
  gl_FragColor = vec4(uHot, a);
  #include <colorspace_fragment>
}
`
