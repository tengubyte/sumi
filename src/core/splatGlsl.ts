import { SPLATTER_GLSL } from "./splatterGlsl.js";

export { COVER_VERTEX as SPLAT_VERTEX } from "./webgl.js";

/** A moving sheet of pigment breaks into islands, then wicks into the paper. */
export const SPLAT_FRAGMENT = `${SPLATTER_GLSL}
uniform vec2 res;
uniform vec3 ink;
uniform vec3 under;
uniform vec4 R0;
uniform vec4 K0;
uniform vec4 M1;
uniform float seed;

// Work in radii along and across the impact. The leading edge carries a second
// reservoir of ink. As it pulls away the thin film behind it tears open.
float sheet(vec2 q, float s, float age, float grain) {
  float spread = sqrt(1.0 - pow(1.0 - clamp01(age / 0.26), 3.0));
  float travel = 1.0 - pow(1.0 - clamp01(age / 0.44), 3.0);
  float settle = smoothstep(0.25, 1.9, age);
  vec2 p = q + spread * (0.52 * warp2(q * 1.65 + s) + grain * 0.044);
  float radius = spread * (1.0 + 0.08 * settle);
  float pool = length(p * vec2(0.81, 1.0)) - radius;
  float angle = (hash2(vec2(s, 4.7)) - 0.5) * 0.72;
  vec2 v = turn(p, angle);
  vec2 head = v - vec2(travel * 2.05, 0.0);
  float front = length(head * vec2(0.74, 1.0)) - 0.79 * radius;
  float film = smin(pool, front, 0.64);
  vec2 n = head / max(length(head), 0.001);
  float lobes = thorns(n, s, 3.5) + 0.42 * thorns(n, s + 11.0, 11.0);
  film -= travel * lobes * (0.34 + 0.6 * max(n.x, 0.0));
  // Narrow channels of pigment survive between holes in the moving sheet.
  float lace = fbm(v * vec2(2.8, 6.5) + s);
  float holes = smoothstep(0.58, 0.74, lace) * smoothstep(0.1, 0.44, age);
  return film + holes * 0.64 - 0.08 * settle * grain;
}

// Torn pieces land in clusters. The leading drops stretch in flight and
// flatten into scalloped blooms as the last of their momentum dissipates.
float islands(vec2 q, float s, float age) {
  float d = 100.0;
  for (int i = 0; i < 9; i++) {
    vec2 id = vec2(float(i) + 13.7, s);
    float a = (hash2(id) - 0.5) * 2.36;
    float r = mix(0.058, 0.29, pow(hash2(id + 5.1), 1.8));
    float reach = 2.0 + hash2(id + 1.2) * (4.1 - abs(a));
    float t = clamp01((age - 0.035) / (0.21 + reach * 0.043));
    vec2 v = turn(q, a) - vec2(reach * t * (2.0 - t), 0.0);
    v.x /= 1.0 + 4.0 * (1.0 - t) + 0.45 * hash2(id + 3.2);
    if (t <= 0.0 || length(v) > r * 1.8) continue;
    d = min(d, blot(v, r * smoothstep(0.0, 0.45, t), s + float(i), 0.54, 0.19));
  }
  return d;
}

float impact(vec2 p, vec4 hit, float s, float age, float px) {
  if (age <= 0.0 || hit.w <= 0.0) return 0.0;
  vec2 q = turn((p - hit.xy) / hit.w, -hit.z);
  float aa = px / hit.w;
  float grain = noise2(p * 0.58) + noise2(p * 0.17) - 1.0;
  float body = length(q) < 5.0 ? sheet(q, s, age, grain) : 100.0;
  float spray = satellites(q, 1.0, s, 41.0, 0.73, 1.1, 7.0, 0.16, age, 0.0, 2.85, aa);
  float d = min(body, min(spray, islands(q, s, age)) + 0.016 * grain);
  if (d > 0.24 + aa) return 0.0;
  float stain = fbm(q * 1.46 + s);
  float depth = smoothstep(0.21, 0.66, stain + 0.15 * grain);
  float edge = 1.0 - smoothstep(0.0, 0.085, abs(d));
  float opacity = mix(1.0, 0.36 + 0.64 * depth, smoothstep(0.14, 1.7, age));
  float pigment = min(1.0, opacity + 0.3 * edge) * (1.0 - smoothstep(-aa, aa, d));
  float bleed = smoothstep(0.12, 1.6, age) * (0.17 + 0.14 * grain);
  return max(pigment, bleed * (1.0 - smoothstep(0.0, 0.23, body)));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / res * size;
  float px = size.y / res.y;
  float a = impact(p, R0, seed, time - 0.06, px);
  float b = impact(p, K0, seed + 31.2, time, px);
  if (M1.z > 0.0 && M1.x > 0.0) {
    vec2 q = turn((p - R0.xy) / M1.x, -R0.z);
    float cone = smoothstep(0.0, 0.24, q.x) * (1.0 - smoothstep(0.4, 1.0, length(q)));
    float cluster = smoothstep(0.32, 0.73, noise2(q * 12.0 + seed));
    float dust = specks(p, M1.y, 0.57 * M1.z * cone * cluster, time - M1.w - length(q) * 0.26, seed, px);
    a = max(a, 0.84 * (1.0 - smoothstep(-px, px, dust)));
  }
  gl_FragColor = vec4(ink * a + under * b * (1.0 - a), a + b * (1.0 - a));
}`;
