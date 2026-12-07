// @ts-check
/** GLSL pieces shared by several point-cloud shaders. */

/**
 * glowDot(falloff): soft round glow for a point sprite, 1 at the centre and
 * 0 at the edge. A higher falloff gives a tighter, sharper dot.
 */
export const GLOW_DOT = /* glsl */ `
float glowDot(float falloff) {
  float d = distance(gl_PointCoord, vec2(0.5));
  return pow(1.0 - clamp(d * 2.0, 0.0, 1.0), falloff);
}
`
