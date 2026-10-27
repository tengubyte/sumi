import { NOISE_GLSL } from "./noiseGlsl.js";

/** The trail's points the shader holds at once. */
export const TRAIL_POINTS = 64;

/**
 * A wet brush dragged across washi along `pts`, oldest first: x, y in units of the canvas height (y down)
 * and the second each was laid. Slow strokes lay more ink, a wider, wetter line; fast ones run dry, thin and
 * broken into hair streaks. A pause pools a dot. Water wicks out past the black into the fibres as roughly
 * t^0.45 and its carbon gathers in a darker tide line where it stops. The ink dries lighter, then fades,
 * oldest first, by `life` seconds. Sizes are in CSS px, `css` of the height each, times `weight`.
 */
export const NIJIMI_FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float css;
uniform float time;
uniform float seed;
uniform float life;
uniform float weight;
uniform vec3 ink;
uniform vec3 pts[${String(TRAIL_POINTS)}];
uniform float count;
${NOISE_GLSL}
float segment(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp01(dot(pa, ba) / max(dot(ba, ba), 1e-12));
  return length(pa - ba * h) - r;
}
// Washi fibres: fine streaks in two directions, in CSS px.
float fibres(vec2 q) {
  float a = noise2(vec2(q.x * 0.075 + q.y * 0.0225, q.y * 0.7 - q.x * 0.1));
  float b = noise2(vec2(q.y * 0.075 - q.x * 0.0175, q.x * 0.65 + q.y * 0.0875));
  return max(a, b);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size.y;
  vec2 q = p / css;
  float px = 1.0 / size.y;
  float fib = fibres(q);
  float body = 0.0;
  float bodyAge = 1e3;
  float halo = 0.0;
  // No stroke reaches further than its widest pool and halo.
  float far = 58.0 * weight * css;
  for (int i = 0; i < ${String(TRAIL_POINTS - 1)}; i++) {
    if (float(i) >= count - 1.0) break;
    vec3 a = pts[i];
    vec3 b = pts[i + 1];
    if (time - b.z > life || segment(p, a.xy, b.xy, far) > 0.0) continue;
    float dt = max(b.z - a.z, 1.0 / 240.0);
    float moved = length(b.xy - a.xy);
    // Ink carried at this speed, in CSS px a second: a slow stroke is loaded, a fast one dry.
    float load = clamp(1.15 - moved / css / dt * 0.0011, 0.12, 1.0);
    // Resting on a spot keeps ink flowing into it.
    float pool = clamp((dt - 0.05) / 0.5, 0.0, 1.0) * step(moved, 2.0 * css);
    float w = (1.6 + 4.2 * load + 7.0 * pool) * 0.9 * weight * css;
    float d = segment(p, a.xy, b.xy, w) + (noise2(q * 0.4 + seed) - 0.5) * 0.64 * css;
    // The ink's age runs along the segment, so the trail fades smoothly, not segment by segment.
    vec2 ba = b.xy - a.xy;
    float along = clamp01(dot(p - a.xy, ba) / max(dot(ba, ba), 1e-12));
    float age = time - mix(a.z, b.z, along);
    // A dry stroke breaks into streaks along its way, as the hairs run out of ink one by one.
    vec2 dir = ba / max(moved, 1e-6);
    float across = dot(p - a.xy, vec2(-dir.y, dir.x)) / max(w, 1e-6);
    float hairs = noise2(vec2(across * 3.2 + seed, dot(q, dir) * 0.045));
    float cover = smoothstep(px, -px, d) * mix(1.0, smoothstep(0.35, 0.6, hairs), smoothstep(0.55, 0.15, load));
    float reach = (1.5 + 11.0 * load * load + 20.0 * pool) * 0.9 * weight * css * pow(clamp01(age / 1.4), 0.45);
    float edge = reach * (0.25 + 1.3 * fib) - d;
    float wick = smoothstep(-px, px, edge) * (0.65 + 0.35 * smoothstep(3.0 * px, 0.0, edge)) * step(0.0, d);
    float fade = 1.0 - smoothstep(life * 0.55, life, age);
    if (cover * fade > body) { body = cover * fade; bodyAge = age; }
    halo = max(halo, wick * (0.45 + 0.55 * load) * fade);
  }
  // Wet sumi is near black and dries a little lighter; the halo is the grey the water carried.
  float a = max(body * mix(0.92, 0.72, smoothstep(0.0, 1.4, bodyAge)), halo * 0.22);
  gl_FragColor = vec4(ink * a, a);
}`;
