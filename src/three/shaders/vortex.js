// Project vortex: light strands, glowing points and the rim glow of the core.
import { GLOW_DOT } from './chunks'

/** Strand shader for an hourglass of the given half height. @param {number} HALF_H */
export const strandVertex = (HALF_H) => /* glsl */ `
uniform float uTime;
attribute float aT;
attribute float aPhase;
attribute vec3 aColor;
varying float vT;
varying float vPhase;
varying vec3 vColor;
varying float vFade;
void main() {
  vT = aT;
  vPhase = aPhase;
  vColor = aColor;
  float y = abs(position.y) / ${HALF_H.toFixed(1)};
  // Fade out at the open ends, brighten towards the waist.
  vFade = (1.0 - smoothstep(0.7, 1.0, y)) * (0.55 + 0.45 * (1.0 - y));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

export const strandFragment = /* glsl */ `
uniform float uTime;
uniform float uFlow;
varying float vT;
varying float vPhase;
varying vec3 vColor;
varying float vFade;
void main() {
  // Streaks of light travelling along each strand.
  float streak = pow(fract(vT * 3.0 - uTime * uFlow + vPhase), 14.0);
  float a = (0.16 + streak * 0.95) * vFade;
  gl_FragColor = vec4(vColor * a, 1.0);
}
`

export const pointVertex = /* glsl */ `
uniform float uSize;
uniform float uTime;
attribute float aRand;
varying float vTw;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  vTw = 0.55 + 0.45 * sin(uTime * (1.2 + aRand * 2.5) + aRand * 30.0);
  gl_PointSize = uSize * (0.5 + aRand) / -mv.z;
}
`

export const pointFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vTw;
${GLOW_DOT}
void main() {
  gl_FragColor = vec4(uColor * glowDot(2.2) * vTw * uOpacity, 1.0);
}
`

export const rimVertex = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`

export const rimFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uStrength;
varying vec3 vN;
varying vec3 vV;
void main() {
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
  gl_FragColor = vec4(uColor * f * uStrength, 1.0);
}
`
