// Certificate galaxy: point sprites for the spiral arms, dust and stars.
import { GLOW_DOT } from './chunks'

export const pointVertex = /* glsl */ `
  uniform float uSize;
  attribute float aScale;
  attribute vec3 aColor;
  varying vec3 vColor;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * aScale / -mv.z;
    vColor = aColor;
  }
`

export const roundFragment = /* glsl */ `
  varying vec3 vColor;
  ${GLOW_DOT}
  void main() {
    gl_FragColor = vec4(vColor * glowDot(3.0), 1.0);
  }
`

export const squareFragment = /* glsl */ `
  varying vec3 vColor;
  void main() {
    vec2 q = abs(gl_PointCoord - 0.5);
    float edge = 1.0 - smoothstep(0.38, 0.5, max(q.x, q.y));
    gl_FragColor = vec4(vColor * edge * 0.75, 1.0);
  }
`
