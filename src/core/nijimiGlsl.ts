import { NOISE_GLSL } from "./noiseGlsl.js";

const TRAIL_SHARED = `
uniform float weight;
uniform float time;
varying vec2 paper;
varying vec2 local;
varying vec4 stroke;
varying vec3 clockData;`;

/** Limit fragment work to a strip around each stroke and a square for each pool. */
export const NIJIMI_VERTEX = `
attribute vec4 startPoint;
attribute vec4 endPoint;
attribute vec3 corner;
uniform vec2 viewport;
uniform vec2 scroll;
${TRAIL_SHARED}
void main() {
  vec2 delta = endPoint.xy - startPoint.xy;
  float len = length(delta);
  vec2 tangent = len > 0.0 ? delta / len : vec2(1.0, 0.0);
  vec2 normal = vec2(-tangent.y, tangent.x);
  float pad = weight * (corner.z > 0.0 ? 63.0 : 12.0 + 23.0 * max(startPoint.w, endPoint.w)) + 2.0;
  local = vec2(mix(-pad, len + pad, corner.x), corner.y * pad);
  paper = startPoint.xy + tangent * local.x + normal * local.y;
  stroke = vec4(len, startPoint.w, endPoint.w, corner.z);
  clockData = vec3(time - startPoint.z, time - endPoint.z, abs(tangent.y));
  vec2 uv = (paper - scroll) / viewport;
  gl_Position = vec4(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0);
}`;

export const NIJIMI_FRAGMENT = `
precision highp float;
uniform float seed;
uniform float life;
uniform vec3 ink;
uniform float px;
${TRAIL_SHARED}
${NOISE_GLSL}

void main() {
  float t = clamp01(local.x / max(stroke.x, 0.001));
  float age = max(0.0, mix(clockData.x, clockData.y, t) - stroke.w);
  if (age >= life) discard;
  float wet = mix(stroke.y, stroke.z, t);
  float pool = smoothstep(0.045, 1.28, stroke.w);
  wet = mix(wet, 1.0, pool);
  float radius = (3.3 + 6.7 * wet + 5.4 * pool) * (0.87 + 0.13 * clockData.z);
  float spread = pow(clamp01((age + stroke.w) / 1.35), 0.45);
  float reach = (1.4 + 12.0 * wet * wet + 11.0 * pool) * spread;
  vec2 d = vec2(local.x - t * stroke.x, local.y) / weight;
  float r = length(d);
  if (r > radius + reach * 1.5 + 2.0 + 9.0 * pool) discard;

  // The paper is stationary. Broad patches draw in water at different rates
  // while short fibres pull narrow veins beyond the wash.
  vec2 p = paper + seed;
  float grain = noise2(p * 0.79) - 0.5;
  float fibre = noise2(vec2(p.x * 0.14 + p.y * 0.07, p.y * 0.61 - p.x * 0.22)) - 0.5;
  float pulp = fbm(p * 0.075) - 0.48;
  float tooth = 0.55 * grain + 0.55 * fibre + 1.4 * pulp;
  // Channels follow the grain outwards from a resting brush.
  vec2 direction = d / max(r, 0.01);
  float channels = noise2(direction * 4.2 + seed) - 0.5;
  float dist = r - radius - tooth * (1.1 + 3.8 * pool) - 7.0 * pool * channels;
  float aa = px / weight;
  float lane = d.y / radius;
  float hair = noise2(vec2(lane * 2.85 + seed, 0.027 * (paper.x + paper.y)));
  float dry = (1.0 - wet) * (0.33 + 0.44 * abs(lane));
  float bristles = smoothstep(dry - 0.12, dry + 0.09, hair + 0.23 * grain);
  float core = (1.0 - smoothstep(-aa, aa, dist)) * mix(bristles, 1.0, smoothstep(0.2, 0.78, wet));
  core *= 0.93 + 0.1 * hair + 0.065 * tooth;

  float front = max(0.1, reach * clamp(0.78 + 1.44 * pulp + 0.33 * fibre + pool * channels * 0.86, 0.2, 1.42));
  float wash = (1.0 - smoothstep(-aa, front, dist)) * (0.32 + 0.57 * wet + 0.16 * pool);
  float rim = 1.0 - smoothstep(0.0, 1.3 + aa, abs(dist - front));
  wash += rim * spread * wet * (0.13 + 0.12 * tooth);
  wash *= (0.84 + 0.32 * pulp + 0.31 * grain) * wet;
  float fade = 1.0 - smoothstep(0.4 * life, life, age);
  float alpha = clamp01(max(core * (1.0 - 0.2 * spread * (1.0 - pool)), wash)) * fade;
  gl_FragColor = vec4(ink * alpha, alpha);
}`;
