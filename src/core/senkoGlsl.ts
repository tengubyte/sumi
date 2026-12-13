import { NOISE_GLSL } from "./noiseGlsl.js";

/**
 * Senko hanabi, a hand-held sparkler, as a loader. `progress` runs its stages: tsubomi (the molten bead
 * swells), botan (a few strong sparks pop), matsuba (sparks fork again and again like pine needles), yanagi
 * (long thin sparks droop like willow) and chirigiku (single sparks drop off and the bead dims). `fall` counts
 * the seconds since it finished, when the bead drops; below 0 it hangs. Each spark is a molten droplet that
 * bursts as a gas bubble grows inside it, so its path forks into two finer ones, up to three times. Lines are
 * in CSS px, `css` of the height each. Light on a transparent canvas, for a dark page.
 */
export const SENKO_FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float css;
uniform float time;
uniform float seed;
uniform float progress;
uniform float fall;
${NOISE_GLSL}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size.y;
  float aspect = size.x / size.y;
  float px = css;
  float done = step(0.0, fall);
  float dropped = done * 2.05 * fall * fall;
  vec2 bead = vec2(0.5 * aspect, 0.435 + dropped);
  vec3 light = vec3(0.0);

  // The bead: molten slag that swells, quivers, glows and dims as it spends itself, then drops.
  vec2 v = p - bead;
  float spend = smoothstep(0.88, 1.0, progress);
  float rb = mix(0.004, 0.021, smoothstep(0.0, 0.12, progress)) * (1.0 - 0.25 * spend);
  float rr = length(v * vec2(1.07, 0.88)) / (rb * (1.0 + 0.07 * sin(atan(v.y, v.x) * 3.0 + time * 13.0) * noise2(vec2(time * 3.0, seed))));
  float fade = 1.0 - smoothstep(0.0, 0.5, fall) * done;
  float flicker = 0.9 + 0.1 * noise2(vec2(time * 25.0, seed));
  vec3 molten = mix(mix(vec3(1.0, 0.84, 0.5), vec3(0.85, 0.24, 0.04), smoothstep(0.2, 1.0, rr)), vec3(0.55, 0.08, 0.02), spend * 0.8);
  float ball = (1.0 - smoothstep(0.88, 1.1, rr));
  light = light * (1.0 - ball) + molten * ball * flicker * fade;
  light += vec3(1.0, 0.4, 0.08) * exp(-max(length(v) - rb, 0.0) / 0.047) * 0.62 * (1.0 - 0.6 * spend) * flicker * fade;

  // The twisted paper it hangs from, burnt to ash where it met the bead.
  float top = bead.y - rb * 0.6 - dropped;
  float sx = 0.5 * aspect + 0.003 * sin(p.y * 30.0 + time * 1.5);
  float paper = (1.0 - smoothstep(0.003 - px, 0.003 + px, abs(p.x - sx))) * step(p.y, top);
  float twist = 0.75 + 0.25 * smoothstep(0.3, 0.7, fract(p.y * 120.0 + (p.x - sx) * 300.0));
  vec3 paperC = mix(vec3(0.77, 0.41, 0.26) * twist, vec3(0.12, 0.1, 0.1), smoothstep(top - 0.05, top - 0.01, p.y));
  light += vec3(1.0, 0.24, 0.025) * 0.13 * exp(-length(v) * 7.5) * fade;
  vec4 col = vec4(min(light, vec3(1.0)), clamp01(max(max(light.r, light.g), light.b)));
  gl_FragColor = vec4(paperC * paper, paper) + col * (1.0 - paper);
}`;

export const SPARK_VERTEX = `
attribute vec4 ends;
attribute vec4 style;
uniform vec2 scale;
varying vec2 uv;
varying vec2 energy;
varying float span;
void main() {
  vec2 d = ends.zw - ends.xy;
  vec2 tangent = d / max(length(d), 0.00001);
  vec2 normal = vec2(-tangent.y, tangent.x);
  float radius = scale.y * (0.52 + 0.55 * style.y);
  vec2 at = mix(ends.xy, ends.zw, style.z) + (normal * style.w + tangent * style.z) * radius * 4.0;
  span = length(d) / radius;
  uv = vec2(style.z * (span + 4.0), style.w * 4.0);
  energy = style.xy;
  gl_Position = vec4(2.0 * at.x * scale.x, 0.13 - 2.0 * at.y, 0.0, 1.0);
}`;

export const SPARK_FRAGMENT = `
precision highp float;
varying vec2 uv;
varying vec2 energy;
varying float span;
void main() {
  float hot = energy.x * (0.28 + 0.72 * min(1.0, uv.x / max(0.001, span)));
  vec2 delta = vec2(uv.x - span, uv.y);
  float tip = exp(-dot(delta, delta) * 0.42) * energy.x;
  float r = uv.y * uv.y + max(delta.x, 0.0) * max(delta.x, 0.0);
  vec3 glow = vec3(1.0, 0.28, 0.025) * exp(-0.24 * r) * 0.26;
  vec3 core = mix(vec3(1.0, 0.39, 0.035), vec3(1.0, 0.98, 0.76), hot);
  vec3 light = (core * exp(-r * 2.1) + glow) * (0.28 + hot + tip) * (0.48 + energy.y * 0.66) * energy.x;
  gl_FragColor = vec4(light + vec3(1.0, 0.82, 0.46) * tip, light.r + tip);
}`;
