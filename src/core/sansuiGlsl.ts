import { NOISE_GLSL } from "./noiseGlsl.js";

export { COVER_VERTEX as SANSUI_VERTEX } from "./webgl.js";

/** The landscape's own clock runs for this many seconds at speed 1. */
export const SANSUI_SECONDS = 6.5;

/**
 * Five ridges, far to near, in a canvas one unit high (y down). Each is brushed left to right, then its
 * wash creeps down from the ridge and thins into mist; the mist drifts and settles by SANSUI_SECONDS.
 * Far ridges are pale soft silhouettes, near ones dark with a hard brush line. The sun spreads like
 * vermilion on damp paper, then bands of mist (kasumi) drift across it.
 */
export const SANSUI_FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 size;
uniform float time;
uniform float seed;
uniform float sun;
uniform float mist;
uniform vec3 ink;
uniform vec3 sunColor;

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
${NOISE_GLSL}
// Four octaves keep the cost of the five overlapping washes down.
float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise2(p);
    p = p * 2.07 + vec2(3.1, 7.7);
    a *= 0.5;
  }
  return v;
}
// Folded noise makes sharp crests and soft valleys, the shape a brush gives a ridge.
float ridge(float x, float s) {
  float v = 0.0;
  float a = 0.55;
  float f = 1.0;
  for (int i = 0; i < 5; i++) {
    float n = noise(x * f + s * 17.0 + float(i) * 3.1);
    v += a * pow(1.0 - abs(n * 2.0 - 1.0), 1.6);
    f *= 2.1;
    a *= 0.48;
  }
  return v;
}
float ease(float t) {
  return 1.0 - pow(1.0 - clamp01(t), 2.0);
}
// The far range spans the sheet. Each closer bank leaves more paper open in the valley.
float skyline(float x, float layer) {
  float s = seed + layer;
  float relief = ridge(x * (3.2 + layer) + 0.3, s);
  float crags = noise(x * 113.0 + s) * 0.025 + noise(x * 331.0 + s) * 0.013;
  float shift = 0.12 * (hash(s) - 0.5);
  if (layer == 0.0) return 0.59 - relief * 0.29 - crags;
  if (layer == 1.0) {
    float peak = abs(x - 0.29 - shift);
    return 0.69 - (0.21 + relief * 0.36) * (1.0 - smoothstep(0.0, 0.34, peak)) - crags;
  }
  float bank = layer == 3.0 ? x : 1.0 - x;
  float slope = smoothstep(0.0, 0.64, bank + shift);
  float foot = layer == 4.0 ? 0.81 : (layer == 3.0 ? 0.59 : 0.52);
  return foot + slope * 0.52 - relief * 0.32 - crags;
}

// Group small pines along the near banks. Sample the skyline at the trunk so
// branches stay upright even on the steep sides of a peak.
float pines(vec2 p, float aspect, float layer, float tooth) {
  float spacing = layer == 4.0 ? 0.045 : 0.029;
  float cell = floor(p.x / spacing);
  float key = cell + layer * 53.0 + seed;
  float cluster = noise(cell * 0.23 + seed);
  if (cluster < 0.42) return 0.0;
  float center = (cell + 0.36 + hash(key) * 0.28) * spacing;
  float height = spacing * (0.6 + 2.6 * hash(key + 17.0)) * cluster;
  float h = (skyline(center / aspect, layer) - p.y) / height + 0.08;
  if (h < 0.0 || h > 1.0) return 0.0;
  float dx = (p.x - center) / height + (hash(key + 2.0) - 0.5) * h * 0.12;
  float branch = noise(h * 13.0 + key + step(0.0, dx) * 5.0);
  float crown = (1.0 - h) * (0.04 + 0.23 * branch) * smoothstep(0.11, 0.39, h);
  float width = max(0.014, crown + tooth * 0.08);
  return (1.0 - smoothstep(width, width + 0.024, abs(dx))) * (0.84 + tooth * 0.15);
}

vec4 kasumiSun(vec2 p, vec2 center, float grain) {
  float r = length(p - center);
  if (r > 0.12 || time <= 0.0) return vec4(0.0);
  float front = 0.082 * ease(time / 1.4);
  float d = r - front + 0.006 * (fbm2(p * 80.0) - 0.5) + grain * 0.002;
  float veil = fbm2(p * vec2(5.0, 60.0) + vec2(ease(time / 5.0), seed));
  float pool = 0.85 + 0.1 * smoothstep(-0.02, 0.0, d) + grain * 0.09;
  float a = (1.0 - smoothstep(-0.002, 0.003, d)) * pool;
  a *= 1.0 - mist * smoothstep(center.y, center.y + 0.076, p.y) * veil;
  return vec4(sunColor * a, a);
}

void main() {
  float aspect = size.x / size.y;
  vec2 p = vec2(gl_FragCoord.x / size.y, 1.0 - gl_FragCoord.y / size.y);
  float x = p.x / aspect;
  float grain = hash2(gl_FragCoord.xy) - 0.5;
  vec4 col = vec4(0.0);
  if (sun > 0.5) col = kasumiSun(p, vec2(aspect * 0.7, 0.24), grain);
  if (p.y < 0.035 || time < 0.41) {
    gl_FragColor = col;
    return;
  }

  // Fixed paper tooth, moving horizontal mist. Reuse both fields across the five washes.
  float tooth = noise2(p * 180.0) - 0.5 + grain;
  float fog = fbm2(p * vec2(3.0, 15.0) + vec2(0.58 * ease(time / 6.5), seed));
  float warp = fbm2(p * 10.0) - 0.47;
  for (int i = 0; i < 5; i++) {
    float layer = float(i);
    float depth = layer * 0.25;
    // Each column starts to soak only when the brush reaches it.
    float age = time - 0.45 - layer * 0.64 - x * 1.1 + tooth * 0.035;
    if (age <= 0.0) continue;
    float below = p.y - skyline(x, layer) + tooth * 0.009;
    float tree = 0.0;
    if (i >= 3 && abs(below) < 0.25) tree = pines(p, aspect, layer, tooth) * smoothstep(0.15, 0.55, age);
    if (below < -0.023 && tree == 0.0) continue;
    float wet = ease(age / 1.8);
    float reach = 0.016 + wet * (0.55 + warp * 0.25);
    float spread = 1.0 - smoothstep(reach * 0.55, reach, below);
    float edge = mix(0.012, 0.002, depth);
    float mask = smoothstep(-edge, edge, below) * spread * smoothstep(0.0, 0.06, age);

    // Drag broken, slanted dry marks down the rock face, independent of the crest.
    float lean = i == 3 || i == 1 ? -0.29 : 0.25;
    vec2 rock = vec2(p.x + lean * p.y + warp * 0.055, p.y);
    float folds = fbm2(rock * vec2(34.0, 7.0) + layer * 13.0);
    float pigment = 0.43 + 0.75 * folds + 0.36 * warp + 0.15 * tooth;
    pigment += 0.27 * smoothstep(0.47, 0.67, folds + tooth * 0.14);
    float crest = 1.0 - smoothstep(0.0, 0.014, abs(below));
    float tone = 0.18 + 0.79 * depth;
    float fade = smoothstep(0.0, 0.42, max(below, 0.0) + 0.12 * warp);
    float veil = smoothstep(0.22, 0.75, fog + fade * 0.42 - depth * 0.18);
    float wash = pigment * (1.0 - fade * 0.86) * (1.0 - mist * veil);
    float a = clamp01(tone * mask * (wash + crest * depth * folds * 0.55));
    a = max(a, tree * tone);
    col = vec4(ink * a, a) + col * (1.0 - a);
  }
  gl_FragColor = col;
}`;
