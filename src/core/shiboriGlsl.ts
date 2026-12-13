import { NOISE_GLSL } from "./noiseGlsl.js";

/** The tie-dye patterns, in the order the shader numbers them. */
export const SHIBORI_PATTERNS = ["arashi", "itajime", "kanoko"] as const;
export type ShiboriPattern = (typeof SHIBORI_PATTERNS)[number];

/** Seconds each dip takes: in, out, and the air turning the dye. */
export const DIP_SECONDS = 1.4;

const SHIBORI_GLSL = `
precision highp float;
uniform vec2 size;
uniform float pixel;
uniform float time;
uniform float seed;
uniform float dips;
uniform vec3 color;
uniform vec3 cloth;
${NOISE_GLSL}
// Indigo straight out of the vat is reduced, yellow-green; air turns it blue.
const vec3 LEUCO = vec3(0.56, 0.62, 0.27);

// 1 where the cloth was bound or clamped and the dye could not reach.
float resist(vec2 p, float s) {
#if PATTERN == 0
  // Arashi: wrapped on a pole and pushed into pleats; the dye misses the pressed crests, in diagonal lines
  // that break and wander, crinkled where the cloth was scrunched along the pole.
  vec2 v = vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8);
  v.y += 0.038 * sin(v.x * 4.2 + s) + 0.015 * sin(v.x * 13.0 + s);
  float ph = v.y * 25.0 + 3.0 * fbm(v * vec2(0.8, 0.4) + s) + 0.52 * noise2(v * vec2(2.5, 19.0) + s);
  float line = pow(0.5 + 0.5 * sin(ph * 6.28318), 1.6);
  float pressed = smoothstep(0.2, 0.8, noise2(vec2(v.x * 4.0, v.y * 40.0) + s));
  float crinkle = 0.5 + 0.5 * sin((v.x * 22.0 + 2.0 * noise2(v * vec2(6.0, 2.0) + s)) * 6.28318);
  return clamp01(line * (0.5 + 0.75 * pressed) * (0.6 + 0.4 * crinkle) + 0.32 * pressed * crinkle);
#elif PATTERN == 1
  // Itajime: folded both ways and clamped between round boards, so the pattern mirrors tile to tile; the
  // dye creeps under the board's edge and reaches less into the creases.
  vec2 g = p / 0.193;
  vec2 f = abs(fract(g * 0.5) * 2.0 - 1.0);
  float bleed = fbm(p * 30.0 + s) - 0.49;
  float edge = length(f) - 0.68 + 0.29 * bleed;
  float board = 1.0 - smoothstep(-0.14, 0.095, edge);
  float ring = 1.0 - smoothstep(0.0, 0.094, abs(edge - 0.16));
  float fold = 1.0 - smoothstep(0.0, 0.084, min(f.x, f.y));
  float dye = smoothstep(0.0, 0.55, length(f)) * (0.92 - 0.33 * bleed);
  return clamp01(board * (0.68 + 0.37 * dye) + 0.48 * ring + 0.52 * fold);
#else
  // Each bound tuft has a dyed centre and radial pleats under the thread.
  vec2 g = p / 0.104;
  g.x += 0.5 * mod(floor(g.y), 2.0);
  vec2 k = floor(g);
  vec2 f = fract(g) - 0.5 + 0.125 * (vec2(hash2(k + s), hash2(k + s + 4.0)) - 0.5);
  float angle = atan(f.y, f.x) + hash2(k + s) * 6.28;
  float crease = cos(angle * 4.0) * 0.03 + sin(angle * 11.0) * 0.022;
  float radius = length(f * vec2(1.0, 1.09)) + crease + 0.18 * (noise2(p * 108.0 + s) - 0.5);
  float knot = 0.29 + 0.093 * hash2(k + 7.0);
  float outer = 1.0 - smoothstep(knot - 0.065, knot + 0.063, radius);
  float core = smoothstep(0.014, 0.15, radius);
  float tie = smoothstep(0.12, 0.24, radius) * pow(0.5 + 0.5 * sin(7.0 * angle), 5.0);
  return outer * core * (1.0 - 0.37 * tie);
#endif
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size.y;
  vec2 css = gl_FragCoord.xy / pixel;
  vec2 folds = warp2(p * 3.1 + seed);
  float r = resist(p + 0.048 * folds, seed);
  // Cotton takes the dye unevenly; the weave shows as a fine over-under grid with slubs in the threads.
  float mott = 0.74 + 0.58 * fbm(p * 7.0 + seed);
  float weave = 0.93 + 0.05 * sin(css.x * 2.1) * sin(css.y * 2.1) + 0.05 * (noise2(vec2(css.x * 0.9, p.y * 6.0) + seed) - 0.5) + 0.04 * (noise2(vec2(p.x * 5.0, css.y * 0.9) + seed) - 0.5);
  vec3 base = max(cloth, vec3(0.004));
  // Light through the dye: a depth of 1 is the full colour, a little is a pale tint of the same hue.
  vec3 ratio = max(color, vec3(0.004)) / base;
  vec3 col = cloth;
  for (int k = 0; k < 6; k++) {
    float fk = float(k);
    if (fk >= dips) break;
    float t0 = 0.15 + fk * ${String(DIP_SECONDS)};
    // The cloth goes in bottom first, so the dye line rises with a ragged edge.
    float level = (time - t0) * 1.7 - (1.0 - p.y) - 0.05 * noise2(vec2(p.x * 6.0, fk * 3.0) + seed);
    float wet = smoothstep(-0.036, 0.052, level + 0.029 * folds.y);
    if (wet <= 0.0) break;
    float ox = smoothstep(t0 + 0.8, t0 + 1.35, time + 0.15 * fbm(p * 5.0 + fk));
    // Each dip weakens the resist a little at its edge.
    float take = (1.0 - r * (1.0 - 0.026 * fk)) * mott;
    vec3 dyed = base * pow(ratio, vec3((1.0 - pow(0.7, fk + 1.0)) * take / 0.88));
    vec3 green = mix(col, mix(LEUCO, color, 0.2 * fk), clamp01(0.78 * take));
    col = mix(col, mix(green, dyed, ox), wet);
  }
  gl_FragColor = vec4(col * weave * (1.0 + folds.x * 0.21), 1.0);
}`;

/**
 * Cloth dyed dip by dip, bound in pattern `pattern` of SHIBORI_PATTERNS. The dye line rises from the
 * bottom; out of the vat the cloth is yellow-green and turns to `color` in the air; each dip is darker, and
 * the dye darkens the way light through it does, so a pale dip of indigo is sky blue, not grey. The resist
 * stays white, with dye creeping in at its edge. Pattern distances are in units of the canvas height; the
 * weave is in CSS px, `pixel` device px each.
 */
export const shiboriFragment = (pattern: number): string => `#define PATTERN ${String(pattern)}\n${SHIBORI_GLSL}`;
