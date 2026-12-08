// Certificate galaxy: point sprites for the spiral arms, dust and stars.
import { GLOW_DOT } from './chunks'

// Animation, after the classic three.js "animated galaxy": every particle
// orbits the centre, inner ones faster than outer ones, so the arms swirl and
// the middle winds into rings. Only positions and brightness change, never the
// colours, and it all runs on the GPU (no extra particles).
//
// Left alone, that winding would eventually turn the whole galaxy into rings.
// So the particles are split into two halves that take turns: each half swirls
// for uLife seconds, fading out as it goes, then restarts invisibly on the arms
// while the other half is at full brightness. The two weights always add up to
// the same total, so the overall brightness never changes.
//
// uSwirl   swirl clock in seconds (frozen while a certificate is open)
// uSpeed   swirl speed (0 for the background stars, which only twinkle)
// uLife    seconds before a half restarts on the arms
// uTime    clock for the twinkle
export const pointVertex = /* glsl */ `
  uniform float uSize;
  uniform float uTime;
  uniform float uSwirl;
  uniform float uSpeed;
  uniform float uLife;
  attribute float aScale;
  attribute vec3 aColor;
  varying vec3 vColor;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec3 p = position;
    float rnd = hash(p.xz + p.y);
    float r = length(p.xz);

    // Which half this particle is in, and how far through its turn that half is.
    float group = step(0.5, fract(rnd * 7.31));
    float age = mod(uSwirl + group * uLife * 0.5, uLife);
    float phase = age / uLife;
    // sin^2 for one half and cos^2 for the other: they always sum to 1.
    float weight = uSpeed > 0.0 ? 2.0 * pow(sin(3.14159265 * phase), 2.0) : 1.0;

    // Orbit: inner particles turn faster (speed / distance), in the same
    // direction the galaxy always turned, so the arms trail and wind up.
    float angle = -uSpeed / (r + 0.6) * age;
    float c = cos(angle);
    float s = sin(angle);
    p.xz = mat2(c, s, -s, c) * p.xz;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * aScale / -mv.z;

    float twinkle = 1.0 + 0.2 * sin(uTime * (0.8 + rnd * 2.4) + rnd * 6.2831);
    vColor = aColor * twinkle * weight;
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
