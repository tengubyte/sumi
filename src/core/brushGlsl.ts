import { NOISE_GLSL } from "./noiseGlsl.js";

/** Places the ribbon from art units into the view box (x, y, width, height), y down. */
export const BRUSH_VERTEX = `
attribute vec2 pos;
attribute float along;
attribute float across;
attribute float radius;
attribute vec2 ends;
uniform vec4 view;
varying float vAlong;
varying float vAcross;
varying float vRadius;
varying vec2 vEnds;
void main() {
  vAlong = along;
  vAcross = across;
  vRadius = radius;
  vEnds = ends;
  vec2 p = (pos - view.xy) / view.zw;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
}`;

/**
 * One stroke up to the brush head at `front`. Along the stroke: a frayed, rounded head, dry gaps that
 * grow toward the end, and a little bleed into the paper. Across it: bristle lines that converge where
 * the stroke tapers. Lengths are in art units; `base` is the brush radius and `px` one device pixel.
 */
export const BRUSH_FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform float front;
uniform float total;
uniform float base;
uniform float px;
uniform float seed;
uniform float dryness;
uniform float dryGrow;
uniform float bristles;
uniform float bleed;
uniform vec3 ink;
varying float vAlong;
varying float vAcross;
varying float vRadius;
varying vec2 vEnds;

${NOISE_GLSL}
// Sine-free hash: sin() of large numbers loses precision on some phone GPUs.
float hash(float n) {
  n = fract(n * 0.1031);
  n *= n + 33.33;
  n *= n + n;
  return fract(n);
}
float noise(float x) {
  float i = floor(x);
  float f = fract(x);
  return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
}

void main() {
  // Past either end of a piece the shape is a round cap, which the reveal counts as part of that end.
  float over = min(vEnds.x, 0.0) + min(vEnds.y, 0.0);
  float a = vAlong - min(vEnds.x, 0.0) + min(vEnds.y, 0.0);
  float r = length(vec2(over, vAcross));
  float A = a / base;
  float side = step(0.0, vAcross) * 17.0;
  float v = clamp(vAcross / max(vRadius, 1e-3), -1.0, 1.0);
  float t = clamp01(a / total);
  float dry = clamp01(dryness + dryGrow * t * t);
  float tooth = noise2(gl_FragCoord.xy * vec2(0.62, 0.85)) - 0.5;
  float pressure = noise(A * 0.44 + side + seed);
  float w = vRadius * (0.82 + 0.33 * pressure + 0.08 * (noise(A * 3.0 + side) - 0.5));
  w += tooth * min(px * 1.8, base * 0.16);

  // Bent bundles separate as pressure falls. Limit strand frequency at thin tips.
  float lane = v + 0.11 * (noise(A * 0.58 + seed + v) - 0.5);
  float strand = lane * min(bristles, base / px * 0.65);
  float bundle = noise2(vec2(A * 0.53 + seed + 31.4, lane * 5.5 + 23.8));
  float hair = noise(strand + 12.37 + seed * 7.0);
  float hold = 0.42 * hair + 0.30 * bundle + 0.28 * noise2(vec2(A, strand * 1.7));
  float f = front + (hold - 0.5) * base * 1.1;
  float head = f - vRadius + vRadius * sqrt(max(1.0 - v * v, 0.0));
  float shown = 1.0 - smoothstep(head - px, head + px, a);

  float rim = smoothstep(0.55, 1.0, abs(v));
  float load = hold + 0.15 * tooth - dry * (0.7 + 0.39 * rim) - rim * 0.11;
  float coverage = smoothstep(-0.06, 0.11, load);
  float tone = 0.88 + bundle * 0.12 + 0.04 * hair + rim * 0.04 + tooth * 0.07;
  // A loaded brush leaves a solid centre until the ink starts running out.
  coverage = mix(1.0, coverage, smoothstep(0.05, 0.34, dry + rim * 0.22));
  float body = (1.0 - smoothstep(w - px, w + px, r)) * coverage * clamp01(tone - dry * (0.47 - bundle * 0.4));
  float halo = bleed * (1.0 - smoothstep(w, w * 1.34 + px, r)) * (1.0 - dry) * (0.7 + tooth);
  float alpha = max(body, halo) * shown;
  if (alpha <= 0.002) discard;
  gl_FragColor = vec4(ink * alpha, alpha);
}`;
