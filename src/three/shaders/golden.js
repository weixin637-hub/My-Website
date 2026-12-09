// @ts-check
/**
 * Shaders for the Skills page's golden galaxy (src/three/GoldenGalaxy.js).
 * Everything is additive light on black, so the glow builds up where pieces
 * overlap, which stands in for a bloom pass without its cost.
 */

/** Cheap 3D value noise, 0..1. */
const NOISE3 = /* glsl */ `
float hash3(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
`

/** 1D value noise that repeats every `period` (so it wraps seamlessly around a ring). */
const NOISE1_PERIODIC = /* glsl */ `
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float noise1p(float x, float period) {
  float i = floor(x);
  float f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash1(mod(i, period)), hash1(mod(i + 1.0, period)), f);
}
`

// ------------------------------------------------------------------ core
/** White-hot centre: white facing the camera, warming to gold at the edge. */
export const coreVertex = /* glsl */ `
varying vec3 vN;
varying vec3 vView;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`
export const coreFragment = /* glsl */ `
varying vec3 vN;
varying vec3 vView;
void main() {
  float ndv = clamp(dot(normalize(vN), normalize(vView)), 0.0, 1.0);
  vec3 col = mix(vec3(1.0, 0.86, 0.45), vec3(1.0, 0.99, 0.94), pow(ndv, 0.6));
  // No hard outline: the white-hot centre melts into the gold around it.
  gl_FragColor = vec4(col, smoothstep(0.0, 0.7, ndv));
}
`

/**
 * The golden globe: a smooth ball that slowly boils (low-frequency noise moves
 * its surface) and glows brightest where it faces you. Its opacity fades to
 * nothing at the silhouette, so it has no visible edge, just a blaze of light
 * that melts into the glow around it, as in the video.
 */
export const shellVertex = /* glsl */ `
uniform float uTime;
uniform float uBoil;
varying vec3 vN;
varying vec3 vView;
varying float vHeat;
${NOISE3}
void main() {
  vec3 dir = normalize(position);
  float n = noise3(dir * 1.6 + vec3(uTime * 0.31, -uTime * 0.22, uTime * 0.27));
  float n2 = noise3(dir * 3.2 - vec3(uTime * 0.4));
  vHeat = n * 0.7 + n2 * 0.3;
  vec3 p = position * (1.0 + ((n - 0.5) * 0.22 + (n2 - 0.5) * 0.08) * uBoil);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * dir);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`
export const shellFragment = /* glsl */ `
uniform float uIntensity;
uniform float uBase;
uniform vec3 uDeep;
uniform vec3 uGold;
varying vec3 vN;
varying vec3 vView;
varying float vHeat;
void main() {
  float ndv = clamp(abs(dot(normalize(vN), normalize(vView))), 0.0, 1.0);
  vec3 col = mix(uDeep, uGold, pow(ndv, 0.8)) + vec3(1.0, 0.95, 0.7) * smoothstep(0.5, 0.85, vHeat) * 0.45;
  // Soft silhouette: fully transparent at the edge, so the globe never shows a hard rim.
  float edge = smoothstep(0.0, 0.65, ndv);
  gl_FragColor = vec4(col, (uBase + 0.35 * vHeat) * edge * uIntensity);
}
`

// ------------------------------------------------------------------ streams
/**
 * Hundreds of lines pouring out of the globe (a few flowing back in). Each line
 * leaves the globe's surface, curls round it and flattens towards the disk; its
 * shape sways and its length breathes in and out over time, and streaks of
 * light run along it (outwards, or inwards for the returning ones).
 * Positions are computed here from the per-line attributes.
 */
export const streamVertex = /* glsl */ `
uniform float uTime;
uniform float uR0;
uniform float uMotion;
attribute float aS;
attribute float aA0;
attribute float aE0;
attribute float aR1;
attribute float aTwist;
attribute float aPhase;
attribute float aSpeed;
attribute vec3 aColor;
varying float vS;
varying float vPhase;
varying float vSpeed;
varying float vFade;
varying vec3 vColor;
void main() {
  float s = aS;
  float breathe = 1.0 + 0.14 * sin(uTime * 0.8 + aPhase * 6.2831) + uMotion * 0.18;
  float r = uR0 + (aR1 - uR0) * pow(s, 1.1) * breathe;
  float ang = aA0 + aTwist * s + sin(uTime * 0.45 + aPhase * 12.0) * 0.22 * s;
  float h = mix(uR0 * cos(aE0), r, smoothstep(0.0, 0.7, s));
  float y = uR0 * sin(aE0) * pow(1.0 - s, 1.7) + sin(s * 5.0 + uTime * 1.3 + aPhase * 20.0) * 0.16 * s;
  vec3 p = vec3(cos(ang) * h, y, sin(ang) * h);
  vS = s;
  vPhase = aPhase;
  vSpeed = aSpeed;
  vColor = aColor;
  vFade = smoothstep(0.0, 0.04, s) * pow(1.0 - s, 0.75);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`
export const streamFragment = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
varying float vS;
varying float vPhase;
varying float vSpeed;
varying float vFade;
varying vec3 vColor;
void main() {
  // Streaks of light travelling along the line (like the Projects vortex strands).
  float streak = pow(fract(vS * 2.2 - uTime * vSpeed + vPhase), 7.0);
  gl_FragColor = vec4(vColor * (1.0 + streak * 0.8), min(1.0, (0.42 + streak * 1.4) * vFade * uOpacity));
}
`

/**
 * Comet-like trails swirling round the globe on tilted circles. Each circle
 * breathes in and out; only a bright head and fading tail of it is lit, and
 * that head races round the circle.
 */
export const swirlVertex = /* glsl */ `
uniform float uTime;
uniform float uMotion;
attribute float aU;
attribute float aR;
attribute float aTilt;
attribute float aYaw;
attribute float aPhase;
attribute float aSpeed;
attribute float aArc;
attribute vec3 aColor;
varying float vU;
varying float vPhase;
varying float vSpeed;
varying float vArc;
varying vec3 vColor;
void main() {
  float ang = aU * 6.2831853;
  float r = aR * (1.0 + 0.16 * sin(uTime * (0.5 + aPhase * 0.6) + aPhase * 20.0) + uMotion * 0.12);
  vec3 p = vec3(cos(ang) * r, sin(ang * 3.0 + uTime * 0.9 + aPhase * 10.0) * 0.07 * r, sin(ang) * r);
  float ct = cos(aTilt), st = sin(aTilt);
  p = vec3(p.x, p.y * ct - p.z * st, p.y * st + p.z * ct);
  float cy = cos(aYaw), sy = sin(aYaw);
  p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  vU = aU;
  vPhase = aPhase;
  vSpeed = aSpeed;
  vArc = aArc;
  vColor = aColor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`
export const swirlFragment = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
varying float vU;
varying float vPhase;
varying float vSpeed;
varying float vArc;
varying vec3 vColor;
void main() {
  // Distance behind the comet's head, as a fraction of the circle.
  float d = fract(uTime * vSpeed + vPhase - vU);
  float tail = 1.0 - smoothstep(0.0, vArc, d);
  float head = smoothstep(0.0, 0.01, d);
  gl_FragColor = vec4(vColor * (1.0 + tail * 0.6), min(1.0, (0.08 + pow(tail, 1.4) * 1.3) * head * uOpacity));
}
`

// ------------------------------------------------------------------ rays
/**
 * Rays of light shooting out of the globe in every direction. Each ray is one
 * line segment whose bright head races outwards and fades as it goes.
 */
export const rayVertex = /* glsl */ `
uniform float uTime;
uniform float uReach;
attribute vec3 aDir;
attribute float aEnd;
attribute float aSeed;
attribute vec3 aColor;
varying vec3 vColor;
varying float vAlpha;
varying float vDist;
void main() {
  float speed = 0.16 + aSeed * 0.22;
  float life = fract(uTime * speed + aSeed * 13.7);
  float head = mix(0.55, uReach, pow(life, 1.25));
  float len = (0.5 + fract(aSeed * 7.0) * 1.6) * (0.35 + life);
  float d = aEnd > 0.5 ? head : max(0.5, head - len);
  vDist = d;
  vAlpha = smoothstep(0.0, 0.06, life) * pow(1.0 - life, 1.3) * mix(0.25, 1.0, aEnd);
  vColor = aColor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(aDir * d, 1.0);
}
`
export const rayFragment = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;
varying float vDist;
void main() {
  gl_FragColor = vec4(vColor, vAlpha * uOpacity);
}
`

// ------------------------------------------------------------------ rings
/**
 * Fiery broken rings: a thin torus whose light comes and goes along its length
 * (periodic noise, so there is no seam), brightest where the tube faces you.
 */
export const ringVertex = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform float uMotion;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vView;
void main() {
  vUv = uv;
  // Moving the camera sets the ring ringing: a travelling wave bends it in and out
  // and the tube swells, then it settles back as the motion dies down.
  float ang = uv.x * 6.2831853;
  float wave = sin(ang * 5.0 + uTime * 7.0 + uSeed) * 0.6 + sin(ang * 9.0 - uTime * 11.0 + uSeed * 2.0) * 0.4;
  vec3 p = position;
  vec2 radial = normalize(position.xy + 1e-5);
  p.xy += radial * wave * uMotion * 0.28;
  p += normal * uMotion * 0.05;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vN = normalize(normalMatrix * normal);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`
export const ringFragment = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform float uOpacity;
uniform float uSoft;
uniform float uHeat;
uniform vec3 uColor;
uniform vec3 uHot;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vView;
${NOISE1_PERIODIC}
void main() {
  const float P = 22.0;
  float x = vUv.x * P;
  float n = noise1p(x + uSeed, P) * 0.68 + noise1p(x * 2.0 + uSeed * 3.0, P * 2.0) * 0.32;
  float drift = noise1p(x * 0.5 + uTime * 0.15 + uSeed, P * 0.5);
  // Movement lights up more of the ring (the gaps close a little).
  float seg = smoothstep(0.5 - uSoft - uHeat * 0.12, 0.62 + uSoft * 0.5, n * 0.8 + drift * 0.25);
  float flick = 0.7 + 0.3 * noise1p(x * 6.0 - uTime * 2.6 + uSeed, P * 6.0);
  float ndv = abs(dot(normalize(vN), normalize(vView)));
  vec3 col = mix(uColor, uHot, pow(ndv, 3.0) * seg);
  gl_FragColor = vec4(col, seg * flick * (0.2 + 0.8 * ndv) * uOpacity * (1.0 + uHeat * 1.3));
}
`

// ------------------------------------------------------------------ jet
/** One bright beam of light leaving the core, fading towards its tip. */
export const jetVertex = /* glsl */ `
varying float vT;
varying vec3 vN;
varying vec3 vView;
void main() {
  vT = uv.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`
export const jetFragment = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
uniform vec3 uColor;
varying float vT;
varying vec3 vN;
varying vec3 vView;
void main() {
  float ndv = abs(dot(normalize(vN), normalize(vView)));
  float body = pow(ndv, 2.2);
  float fade = pow(1.0 - vT, 1.7) * smoothstep(0.0, 0.04, vT);
  float flick = 0.82 + 0.18 * sin(uTime * 9.0 + vT * 24.0);
  vec3 col = mix(uColor, vec3(1.0), body * (1.0 - vT));
  gl_FragColor = vec4(col, body * fade * flick * uOpacity);
}
`
