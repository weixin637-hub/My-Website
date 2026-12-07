// Shaders for the organic, glittering "globe" planets on the roadmap.
// The surface is a noise-displaced sphere that slowly morphs, shaded with an
// iridescent deep/mid/hot palette, a fresnel rim and twinkling glitter.

// Simplex 3D noise: Ian McEwan / Ashima Arts (MIT licence).
export const SIMPLEX = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`

// Shared surface displacement so the glitter points sit exactly on the blob.
const DISPLACE = /* glsl */ `
uniform float uTime;
uniform float uRadius;
uniform float uAmp;
uniform float uFreq;
uniform float uSeed;
float displace(vec3 n) {
  vec3 s = vec3(uSeed * 7.31, uSeed * 3.17, uSeed * 5.13);
  return snoise(n * uFreq + s + vec3(uTime * 0.11)) * uAmp
       + snoise(n * uFreq * 2.2 - s - vec3(uTime * 0.07)) * uAmp * 0.12;
}
`

export const globeVertex = /* glsl */ `
${SIMPLEX}
${DISPLACE}
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vObjDir;
void main() {
  vec3 n = normalize(position);
  vec3 p0 = n * (uRadius + displace(n));

  // Recompute the normal of the displaced surface with finite differences.
  vec3 helper = abs(n.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 t = normalize(cross(n, helper));
  vec3 b = normalize(cross(n, t));
  float e = 0.012;
  vec3 n1 = normalize(n + t * e);
  vec3 n2 = normalize(n + b * e);
  vec3 p1 = n1 * (uRadius + displace(n1));
  vec3 p2 = n2 * (uRadius + displace(n2));
  vec3 nrm = normalize(cross(p1 - p0, p2 - p0));
  if (dot(nrm, n) < 0.0) nrm = -nrm;

  vObjDir = n;
  vNormalV = normalize(normalMatrix * nrm);
  vec4 mv = modelViewMatrix * vec4(p0, 1.0);
  vViewPos = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`

export const globeFragment = /* glsl */ `
${SIMPLEX}
uniform float uTime;
uniform float uSeed;
uniform float uOpacity;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uHot;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vObjDir;

void main() {
  vec3 N = normalize(vNormalV);
  vec3 V = normalize(-vViewPos);
  vec3 L = normalize(vec3(-0.45, 0.6, 0.75));
  float diff = max(dot(N, L), 0.0);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);

  vec3 d = vObjDir;
  float s = uSeed * 3.7;
  float n1 = snoise(d * 2.1 + vec3(s, 0.0, uTime * 0.04));
  float n2 = snoise(d * 6.5 + vec3(0.0, s, -uTime * 0.03));
  float n3 = snoise(d * 1.3 + vec3(3.1 + s, 1.7, uTime * 0.035));

  // Iridescent base: deep -> mid, swirled by noise and light.
  vec3 col = mix(uDeep, uMid, smoothstep(-0.55, 0.85, n1 * 0.75 + diff * 0.55));
  // Warm nebula patches.
  float hot = smoothstep(0.3, 0.95, n3);
  col = mix(col, uHot, hot * 0.75);
  // Fine streaky texture.
  col *= 0.86 + 0.16 * n2;

  // Glitter: hashed cells that twinkle.
  vec3 cell = floor(d * 140.0);
  float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float tw = 0.5 + 0.5 * sin(uTime * 3.2 + h * 50.0);
  float spark = step(0.982, h) * tw;

  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 48.0);

  // Warm light glowing from inside the globe, strongest facing the viewer.
  float facing = max(dot(N, V), 0.0);
  vec3 core = uHot * pow(facing, 3.5) * (0.35 + 0.45 * smoothstep(-0.2, 0.8, n3));

  vec3 lit = core + col * (0.32 + 0.9 * diff)
           + uMid * fres * 0.85
           + uHot * pow(fres, 5.0) * 0.5
           + vec3(spec * 0.55)
           + vec3(spark * (0.4 + diff));
  gl_FragColor = vec4(lit, uOpacity);
  #include <colorspace_fragment>
}
`

export const glitterVertex = /* glsl */ `
${SIMPLEX}
${DISPLACE}
uniform float uSize;
attribute float aRand;
varying float vTwinkle;
void main() {
  vec3 n = normalize(position);
  vec3 p = n * (uRadius + displace(n) + 0.012);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vTwinkle = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * (1.5 + aRand * 3.0) + aRand * 40.0));
  gl_PointSize = uSize * (0.4 + aRand) / -mv.z;
}
`

export const glitterFragment = /* glsl */ `
uniform vec3 uTint;
uniform float uOpacity;
varying float vTwinkle;
void main() {
  float d = distance(gl_PointCoord, vec2(0.5));
  float a = pow(1.0 - clamp(d * 2.0, 0.0, 1.0), 2.5);
  gl_FragColor = vec4(uTint * a * vTwinkle * uOpacity, 1.0);
  #include <colorspace_fragment>
}
`

// "Universe bubble": a huge see-through sphere of nebula around each globe.
// Additive, so it reads as a glowing shell from outside and a sky from inside.
export const bubbleVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vUv = uv;
  vNormalV = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`

export const bubbleFragment = /* glsl */ `
uniform sampler2D uMap;
uniform vec3 uRim;
uniform float uOpacity;
uniform float uOffset;
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vec3 N = normalize(vNormalV);
  vec3 V = normalize(-vViewPos);
  float fres = pow(1.0 - abs(dot(N, V)), 3.0);
  vec3 tex = texture2D(uMap, vec2(vUv.x + uOffset, vUv.y)).rgb;
  vec3 col = tex + uRim * fres * 0.22;
  gl_FragColor = vec4(col * uOpacity, 1.0);
  #include <colorspace_fragment>
}
`

/** Colour themes per stage (deep, mid, hot), inspired by the reference globes. */
export const GLOBE_THEMES = [
  { deep: '#0c2f7a', mid: '#3cc8e8', hot: '#ff9466' },
  { deep: '#2a1470', mid: '#8b7bff', hot: '#ff79d2' },
  { deep: '#0b4e5c', mid: '#55e6cb', hot: '#ffcf70' },
  { deep: '#4a1048', mid: '#ff6fae', hot: '#ffc08a' },
  { deep: '#132a72', mid: '#6aa6ff', hot: '#f3a0ff' },
  { deep: '#1d3d6b', mid: '#7fd7ff', hot: '#ffb86b' },
]
