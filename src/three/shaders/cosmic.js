// Home background: particles that morph between shapes as the page scrolls.
import { GLOW_DOT } from './chunks'

export const vertexShader = /* glsl */ `
uniform float uProgress;
uniform float uTime;
uniform float uSize;
attribute vec3 aPosB;
attribute vec3 aPosC;
attribute vec3 aColA;
attribute vec3 aColB;
attribute vec3 aColC;
attribute float aRand;
varying vec3 vColor;
varying float vAlpha;

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

void main() {
  float p = clamp(uProgress, 0.0, 2.0);
  // Staggered per particle so each morph ripples through the cloud.
  float d = aRand * 0.3;
  float f1 = smoothstep(0.0, 1.0, clamp((p - d) / 0.7, 0.0, 1.0));
  float f2 = smoothstep(0.0, 1.0, clamp((p - 1.0 - d) / 0.7, 0.0, 1.0));

  vec3 pos = mix(mix(position, aPosB, f1), aPosC, f2);
  vec3 col = mix(mix(aColA, aColB, f1), aColC, f2);

  // Mid-transition chaos: particles swirl outward, then settle into the new form.
  float m = sin(3.14159265 * f1) + sin(3.14159265 * f2);
  pos.xz = rot(m * (1.2 + aRand * 2.4)) * pos.xz;
  pos += normalize(pos + vec3(0.0001)) * m * (0.4 + aRand * 1.2);
  pos.y += sin(aRand * 40.0 + uTime * 0.8) * m * 0.5;

  // Continuous rotation; the galaxy spins faster near its core.
  float r = length(pos.xz);
  float galaxy = f1 * (1.0 - f2);
  pos.xz = rot(uTime * (0.12 + galaxy * 0.35 / (0.6 + r * 0.45))) * pos.xz;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.45 + aRand) / -mv.z;
  vColor = col;
  vAlpha = 1.0 - clamp(m, 0.0, 1.0) * 0.45;
}
`

export const fragmentShader = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
${GLOW_DOT}
void main() {
  gl_FragColor = vec4(vColor * glowDot(2.6) * vAlpha, 1.0);
}
`
