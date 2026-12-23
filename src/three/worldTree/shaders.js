/*
 * Shaders for the cover page's world tree and its wormhole.
 *
 * The tree grows the way the reference video's does: new wood appears white-hot,
 * cools to the tree's colour, then the trunk and big limbs go dark while the twigs
 * stay lit. Every stick knows when it grows (aBirth), so a single number, uGrow,
 * plays the whole animation on the graphics card.
 */

import { PULSE_EVERY, windGlsl } from './wind'

export const treeVertex = /* glsl */ `
attribute vec3 aStart;
attribute vec3 aEnd;
attribute vec2 aRadii;
attribute vec2 aBirth;
uniform float uGrow;
uniform float uTime;
uniform float uGust;
varying float vBirth;
varying float vRand;
varying float vRoot;
varying vec3 vAt;
varying float vAge;
varying float vLight;
varying float vDepth;
varying float vHigh;
varying float vRim;
varying float vOut;
${windGlsl}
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
  vRand = fract(sin(float(gl_InstanceID) * 12.9898) * 43758.5453);
  vRoot = step(max(aStart.y, aEnd.y), 0.045);
  vAt = p;

  vAge = uGrow - vBirth;
  vec3 n = normalize(normalMatrix * mix(side, axis * (position.y - 0.5) * 2.0, abs(normal.y)));
  vLight = 0.72 + 0.28 * dot(n, normalize(vec3(-0.4, 0.8, 0.5)));
  vRim = 1.0 - abs(n.z);
  // How far out it is, 0..1: from the heart of the crown to its edge. Roots go
  // by how far along they are.
  float crown = length((p.xy - vec2(0.0, 1.22)) / vec2(1.24, 1.08)) * 0.86 + vBirth * 0.14;
  vOut = p.y > 0.0 ? min(crown, vBirth * 1.15) : vBirth;
  vDepth = smoothstep(-1.1, 0.5, p.z);
  vHigh = clamp(p.y / 2.4, 0.0, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(wind(p, vBirth, uTime, uGust), 1.0);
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
varying float vRand;
varying float vRoot;
varying vec3 vAt;
uniform float uTime;
uniform float uGust;
uniform float uGrow;
uniform float uFade;

void main() {
  vec3 lit = mix(uMain, uSecond, smoothstep(0.25, 0.95, vHigh));
  // Where it ends up: almost black at the heart, then deep amber, then bright at the tips.
  vec3 rest = mix(uBark, uMain * uMain * 0.2, smoothstep(0.4, 0.74, vOut));
  rest = mix(rest, lit * 0.9, smoothstep(0.6, 0.94, vOut));
  rest = mix(rest, mix(lit, uHot, 0.22), smoothstep(0.86, 1.06, vOut));
  // A thin edge of light keeps the dark limbs clear of the night.
  rest += lit * vRim * vRim * vRim * 0.07 * (1.0 - smoothstep(0.5, 0.85, vOut));
  // Leaves catch the light, each in its own time, and more of them in a gust.
  float leaf = smoothstep(0.55, 0.95, vOut);
  float glint = sin(uTime * (0.7 + 2.2 * vRand) + vRand * 60.0) * 0.5 + 0.5;
  rest *= 1.0 + leaf * (0.42 * glint - 0.16);
  rest += uHot * leaf * pow(glint, 14.0) * step(0.62, vRand) * (0.5 + 0.5 * uGust);
  // A pulse of light climbs the roots, then the trunk, then runs out along every branch.
  float where = uTime / ${PULSE_EVERY.toFixed(1)} + (vRoot > 0.5 ? vBirth : -vBirth);
  float gap = min(fract(where), 1.0 - fract(where));
  // It runs in thin winding veins on the thick wood, and fills the thin.
  float vein = pow(0.5 + 0.5 * sin(vAt.x * 46.0 + vAt.z * 30.0 + sin(vAt.y * 11.0) * 1.6), 3.0);
  vein = mix(vein, 0.75, smoothstep(0.2, 0.5, vBirth));
  float strength = mix(0.95, 0.5, smoothstep(0.3, 0.6, vBirth)) * (1.0 - 0.75 * leaf);
  rest += uMain * vec3(1.0, 1.35, 1.0) * exp(-gap * gap / 0.0035) * vein * strength;
  float age = max(vAge, 0.0);
  // New wood's heat, gone entirely once the tree has settled.
  float heat = 1.0 - smoothstep(1.05, 1.42, uGrow);
  vec3 c = mix(rest, lit, exp(-age * 4.2) * heat);
  c = mix(c, uHot, exp(-age * 9.0) * heat);
  // Shade toward the tree's own deep colour, so yellow twigs turn amber, not olive.
  float shade = vLight * mix(0.45, 1.1, vDepth);
  c = mix(c * uMain, c, clamp(shade * 1.15 - 0.1, 0.0, 1.0)) * mix(0.6, 1.08, shade);
  gl_FragColor = vec4(c, uFade);
  #include <colorspace_fragment>
}
`

/* ---------- the wormhole ---------- */

export const diskVertex = /* glsl */ `
attribute float aPhase; // where along its spiral path it starts
attribute float aAngle; // its angle on the disc
attribute float aRand;
uniform float uTime;
uniform float uRadius;
uniform float uHole;
uniform float uSize;
uniform float uOpen;
uniform float uGlow; // 1, more while it's pointed at
varying vec3 vColor;
varying float vAlpha;

void main() {
  // Falling in: from the rim to the hole along a spiral, over and over.
  float fall = fract(aPhase + uTime * 0.012);
  // Slower at first, so the wide outer rings stay as full as the middle.
  float r = uRadius * pow(uHole / uRadius, pow(fall, 1.75));
  float f = r / uRadius;
  float a = aAngle + log(f) * 1.55 - uTime * 0.09;
  r *= uOpen;
  vec3 p = vec3(cos(a) * r, sin(a) * r, (aRand - 0.5) * 0.02);

  // Yellow at the hole, orange round the crown, then red, and blue at the rim.
  vec3 c = mix(vec3(1.0, 0.6, 0.12), vec3(1.0, 0.24, 0.03), smoothstep(0.2, 0.6, f));
  c = mix(c, vec3(0.9, 0.08, 0.03), smoothstep(0.68, 0.9, f));
  c = mix(c, vec3(0.16, 0.26, 1.0), smoothstep(0.88, 1.0, f) * 0.85);
  vColor = c;
  vAlpha = mix(0.75, 0.62, smoothstep(0.2, 0.85, f)) * (0.45 + 0.55 * aRand);
  vAlpha *= smoothstep(1.0, 0.9, f);
  vAlpha *= smoothstep(0.0, 0.06, fall) * uGlow;

  vec4 view = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = uSize * (0.6 + 0.8 * aRand) / -view.z;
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

export const holeVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

/** How far bent space reaches, in disc radii: fully drawn up to the first, gone by the second. */
export const LENS_REACH = [1.55, 2]

/*
 * Space bent round the wormhole, as on the owner login page (blackHoleScene.js) but
 * much gentler: each pixel shows the stars from where their light really came from.
 * Near the rim they are drawn out into short arcs; further away they sit almost
 * where they are. Distances are in disc radii, star sizes in CSS pixels.
 */
export const lensFragment = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform float uOpen;
uniform float uExtent; // this square's half-width, in disc radii
uniform float uPixels; // the disc's radius on screen, in CSS px

const float BEND = 0.93;  // the login page's hole bends light 2.7 of its own radii out
const float TWIST = 0.45;  // how far space is dragged round at the rim (login page: 2.2)

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
vec3 tintOf(float h) {
  if (h < 0.5) return vec3(1.0);
  if (h < 0.7) return vec3(0.86, 0.9, 1.0);
  if (h < 0.85) return vec3(1.0, 0.89, 0.78);
  return vec3(1.0, 0.83, 0.92);
}
// One star in some cells of a grid: dust (kind 0), bright dots (1) or sparkles (2).
// Bending squeezes stars thin; soft blurs their edges to match, so they stay smooth.
vec3 stars(vec2 P, float cellPx, float chance, float kind, float seed, float soft) {
  vec2 g = P / cellPx;
  vec2 cell = floor(g) + seed;
  float h = hash(cell);
  if (h > chance) return vec3(0.0);
  vec2 at = (vec2(hash(cell + 3.1), hash(cell + 7.7)) * 0.6 + 0.2) * cellPx;
  vec2 dl = fract(g) * cellPx - at;
  float len = length(dl);
  vec3 tint = tintOf(hash(cell + 9.4));
  if (kind < 0.5) {
    float r = 0.55 + 0.5 * hash(cell + 1.3);
    return tint * smoothstep(r + 0.7 * soft, r - 0.4 * soft, len) * (0.4 + 0.5 * hash(cell + 2.2));
  }
  float twinkle = 0.8 + 0.2 * sin(uTime * (1.2 + 2.5 * hash(cell + 5.9)) + h * 50.0);
  if (kind < 1.5) return tint * smoothstep(1.1 + 0.7 * soft, 1.1 - 0.5 * soft, len) * twinkle;
  float L = 8.0 + 4.0 * hash(cell + 1.3);
  vec2 a = abs(dl);
  float spike = pow(max(0.0, 1.0 - a.x / L), 1.5) * smoothstep(soft, 0.0, a.y) + pow(max(0.0, 1.0 - a.y / L), 1.5) * smoothstep(soft, 0.0, a.x);
  return tint * (spike + smoothstep(1.2 + 0.8 * soft, 0.6, len) + exp(-len / 3.0) * 0.25) * twinkle;
}

void main() {
  vec2 p = vUv * uExtent;
  float d = length(p);
  float reach = smoothstep(${LENS_REACH[1].toFixed(2)}, ${LENS_REACH[0].toFixed(2)}, d);
  float shown = reach * smoothstep(0.88, 1.04, d) * uOpen;
  if (shown <= 0.0) discard;
  float e2 = BEND * BEND * uOpen / (d * d);
  vec2 from = p * (1.0 - e2);
  float twist = TWIST * uOpen / (d * d);
  from = vec2(cos(twist) * from.x - sin(twist) * from.y, sin(twist) * from.x + cos(twist) * from.y);
  // They rise slowly, like the rest of the page's stars, curving as they pass by.
  vec2 P = from * uPixels - vec2(0.0, uTime * 1.8);
  float many = mix(0.42, 0.8, smoothstep(1.6, 1.1, d));
  float soft = 1.0 + e2;
  vec3 c = stars(P, 22.0, 0.55 * many, 0.0, 0.0, soft) + stars(P, 60.0, 0.45 * many, 1.0, 17.0, soft) + stars(P, 115.0, 0.42 * many, 2.0, 41.0, soft);
  c *= min(1.35, 1.0 / max(1.0 - e2 * e2, 0.1)) * shown; // bending also brightens
  float a = clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0);
  if (a < 0.004) discard;
  gl_FragColor = vec4(c / a, a);
}
`

/* The hole itself, black with a hot lip, and the glowing gas its specks swim in. */
export const holeFragment = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform float uOpen;
uniform float uGlow; // 1, more while it's pointed at
uniform float uHole; // the hole's radius, as a share of the disc's

void main() {
  float d = length(vUv);
  float edgeAt = uHole * uOpen;
  float inHole = 1.0 - smoothstep(edgeAt * 0.94, edgeAt, d);
  float off = (d - edgeAt) / (uHole * 0.28);
  float lip = exp(-off * off) * 0.9;
  // Four bands of gas, wound and turning with the specks in diskVertex.
  float turn = atan(vUv.y, vUv.x) - log(max(d, 0.01)) * 1.55 + uTime * 0.09;
  float bands = 0.62 + 0.38 * cos(turn * 4.0 - 0.7);
  float fire = bands * smoothstep(1.0, 0.62, d) * 0.8 * uGlow;
  vec3 gas = mix(vec3(1.0, 0.34, 0.05), vec3(0.62, 0.05, 0.05), smoothstep(0.4, 1.0, d));
  vec3 c = (vec3(1.0, 0.42, 0.08) * lip + gas * fire) * (1.0 - inHole);
  gl_FragColor = vec4(c, max(inHole, clamp(lip + fire, 0.0, 1.0)) * uOpen);
  #include <colorspace_fragment>
}
`

/* ---------- leaves drifting down, and fireflies floating up ---------- */

export const sparkVertex = /* glsl */ `
attribute float aRand;
uniform float uTime;
uniform float uSize;
varying float vA;
void main() {
  float life = fract(aRand + uTime * (0.035 + 0.035 * fract(aRand * 7.0)));
  float firefly = step(0.68, fract(aRand * 31.0));
  float t = uTime + aRand * 40.0;
  vec3 p = position;
  // A leaf swings from side to side as it falls, carried along by the wind...
  vec3 leaf = p + vec3(sin(t * 1.1) * 0.16 + life * 0.45, -life * 1.7, cos(t * 0.9) * 0.14);
  // ...a firefly wanders upward, blinking.
  vec3 fly = p + vec3(sin(t * 0.6) * 0.22, life * 1.1 - 0.9, cos(t * 0.5) * 0.22);
  p = mix(leaf, fly, firefly);
  vA = smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.7, life);
  vA *= mix(0.65 + 0.35 * sin(t * 3.0), 0.3 + 0.7 * pow(0.5 + 0.5 * sin(t * 2.2), 2.0), firefly);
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
