import { NOISE_GLSL } from "./noiseGlsl.js";

/** The divider's timeline in seconds: the second band has settled by 1.4. */
export const BAND_SECONDS = 1.4;
/** The transition's timeline in seconds: every band at rest, the page hidden, at 0.95; all gone by 1.9. */
export const COVERED_AT = 0.95;
export const MIST_SECONDS = 1.9;

const KASUMI_GLSL = `
precision highp float;
uniform vec2 size;
uniform float css;
uniform float time;
uniform float seed;
${NOISE_GLSL}
float easeOut(float x) { x = clamp01(x); return 1.0 - (1.0 - x) * (1.0 - x) * (1.0 - x); }
float easeIn(float x) { x = clamp01(x); return x * x * x; }

// A flat stroke from x0 to x1 along the line y = cy, its ends drawn out to blunt points like a fingertip.
float seg(vec2 p, float x0, float x1, float cy, float rr) {
  float tip = max(x0 - p.x, p.x - x1);
  return length(vec2(max(tip, 0.0), p.y - cy)) - rr;
}

// Where stroke j of a band begins, -1 at the top of the band and 1 at its bottom. The strokes are uneven.
float lane(float j, float s) {
  return j < 0.5 ? -1.0 : j > 4.5 ? 1.0 : -1.0 + 0.4 * j + 0.26 * (hash2(vec2(s, j)) - 0.5);
}

// The stroke the last band() found the pixel nearest to.
float stroke;

// Negative inside one band: five strokes of uneven thickness laid edge to edge, each stopping short of the
// band end by its own amount, so an end steps in as fingers. cy is the centre line, hh the half height, xc
// the centre and len the length. open, 0 at rest, draws the fingers apart while the band is on the move.
float band(vec2 p, float cy, float hh, float xc, float len, float s, float open) {
  p.y += hh * 0.17 * (noise2(vec2(p.x * 1.3, s)) - 0.5);
  float reach = min(5.0 * hh, 0.2 * len) * (1.0 + 2.0 * open);
  float d = 1e3;
  for (int j = 0; j < 5; j++) {
    float fj = float(j);
    float t0 = lane(fj, s);
    float t1 = lane(fj + 1.0, s);
    float e0 = hash2(vec2(s + fj * 1.3, 11.0));
    float e1 = hash2(vec2(s + fj * 1.3, 12.0));
    // Some strokes stop short of the next and leave a slit of paper between them. Never in the cover.
    float wide = hash2(vec2(s, fj + 20.0)) < 0.45 - float(COVER) ? -0.04 : 0.07;
#if COVER == 0
    // Elongated shelves with narrow slits of paper between them.
    e0 = mix(e0, mod(fj, 2.0), 0.48);
    e1 = mix(e1, mod(fj + 1.0, 2.0), 0.54);
    wide = (j == 1 || j == 3) ? -0.073 : 0.012;
    reach = len * (0.37 + open * 0.26);
#endif
    float one = seg(p, xc - len * 0.5 + reach * e0 * e0, xc + len * 0.5 - reach * e1 * e1, cy + hh * 0.5 * (t0 + t1), hh * (0.5 * (t1 - t0) + wide));
    if (one < d) { d = one; stroke = fj; }
  }
  return d + 0.004 * (noise2(p * 26.0 + s) - 0.5);
}

// Gold leaf laid in squares, row on row out of step, each square and each stroke a shade apart, brighter
// where two squares overlap; fine creases; worn patches where the ground shows; sunago dust and kirihaku
// flakes gather near the edge; a faint shade at the edge; a slow sheen that each square catches differently.
vec3 gold(vec2 p, float d, float s, float sheenAt) {
  vec2 g = (p + 0.008 * (vec2(noise2(p * 3.0 + s), noise2(p * 3.0 + s + 7.3)) - 0.5)) / 0.195;
  g.x += 0.37 * floor(g.y);
  vec2 k = floor(g);
  vec2 f = fract(g);
  vec3 col = mix(vec3(0.56, 0.31, 0.08), vec3(1.0, 0.88, 0.49), 0.42 * hash2(k + s) + 0.58 * fbm(p * 5.0 + s));
  col *= 0.92 + 0.14 * hash2(vec2(stroke, s));
  col = mix(col, vec3(0.6, 0.4, 0.2), 0.2 * smoothstep(0.6, 0.85, noise2(p * 7.0 + s + 3.0)));
  float joint = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * 0.11;
  col *= 1.0 + 0.07 * (1.0 - smoothstep(0.0, 1.5 * css, joint));
  col *= 0.975 + 0.05 * noise2(p * vec2(150.0, 50.0) + s);
  float near = (1.0 - smoothstep(0.0, 0.07, -d));
  vec2 kd = floor(p / (1.2 * css));
  float speck = step(0.996 - 0.04 * near, hash2(kd + s + 2.0));
  col = mix(col, hash2(kd + 9.0) > 0.85 ? vec3(0.55, 0.4, 0.15) : vec3(1.0, 0.9, 0.62), speck * 0.7);
  vec2 kk = floor(p / 0.018);
  vec2 fk = fract(p / 0.018) - 0.5;
  float flake = step(1.0 - 0.08 * near, hash2(kk + s + 5.0)) * step(max(abs(fk.x), abs(fk.y)), 0.22);
  col = mix(col, vec3(0.98, 0.85, 0.52), flake * 0.8);
  float gleam = sin(p.x * 7.0 + p.y * 1.6 + s + hash2(k) * 0.62);
  col += vec3(0.19, 0.16, 0.065) * smoothstep(-0.2, 1.0, gleam);
  float sweep = p.x - p.y * 0.6 - sheenAt;
  col += vec3(1.0, 0.86, 0.55) * 0.16 * (0.4 + hash2(k + s + 7.0)) * exp(-sweep * sweep / 0.05);
  float rim = (1.0 - smoothstep(css, 3.0 * css, -d));
  return mix(col, vec3(0.45, 0.31, 0.1), 0.18 * rim);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size.y;
  float aspect = size.x / size.y;
  float px = 1.0 / size.y;
  vec4 acc = vec4(0.0);
#if COVER == 1
  const int N = 5;
#else
  const int N = 2;
#endif
  // From the top band down, so a pixel one band has filled costs nothing in the bands under it.
  for (int i = N - 1; i >= 0; i--) {
    if (acc.a > 0.999) break;
    float fi = float(i);
    float s = seed + fi * 3.7;
    float dir = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
#if COVER == 1
    // Five bands overlap enough to hide the page; their stepped ends only show on the way in and out, even
    // on a tall screen, since each band runs past both edges by more than its steps.
    float cy = (fi + 0.25) / 5.0 + 0.02 * (hash2(vec2(s, 1.0)) - 0.5);
    float hh = 0.17;
    float fade = 1.0;
    float len = aspect * 1.7 + 8.0 * hh;
    float delay = 0.06 * fi;
    float rest = aspect * 0.5 + dir * 0.1 * (hash2(vec2(s, 2.0)) - 0.5);
    float off = len * 0.5 + aspect * 0.5 + 0.3;
    float open = 1.0 - easeOut((time - delay) / 0.7);
    float away = easeIn((time - ${String(COVERED_AT)} - delay) / 0.7);
    float xc = rest - dir * off * open + dir * off * 1.6 * away;
    open += away;
#else
    float cy = 0.332 + fi * 0.34;
    float hh = 0.19;
    float len = aspect * (0.71 + 0.035 * fi);
    float delay = 0.15 * fi;
    float rest = aspect * 0.5 - dir * aspect * 0.113;
    float off = len * 0.5 + aspect * 0.5 + 0.3;
    float open = 1.0 - easeOut((time - delay) / 1.2);
    float xc = rest - dir * off * open;
    float fade = dir;
#endif
    if (abs(p.y - cy) > hh * 1.25) continue;
    float d = band(p, cy, hh, xc, len, s, open);
    // Bokashi: toward one long edge the leaf gives way to sprinkled dust, and further in while the band moves.
    float thin = 1.0 - smoothstep(-1.05, -0.2 - 0.25 * float(COVER) + 0.3 * open, fade * (p.y - cy) / hh);
    vec2 c = p / (2.6 * css);
    vec3 h = vec3(hash2(floor(c) + s), hash2(floor(c) + s + 3.0), hash2(floor(c) + s + 5.0));
    float dust = step(length(fract(c) - 0.5 + 0.4 * (h.xy - 0.5)), 0.1 + 0.32 * h.x) * step(pow(thin, 1.3), h.z);
    float leaf = step(thin, 0.2 + 0.35 * noise2(p * vec2(30.0, 6.0) + s));
    float a = (1.0 - smoothstep(-px, px, d)) * max(leaf, dust);
#if COVER == 0
    float flakes = step(0.87, h.z) * (1.0 - smoothstep(0.0, 0.34, length(fract(c) - 0.5)));
    a = max(a, flakes * (1.0 - smoothstep(0.0, 0.086, d)) * 0.94);
#else
    // All five layers must be opaque during the page swap.
    a = max(a, 1.0 - smoothstep(0.0, 0.065, open));
#endif
    if (a <= 0.0) continue;
    vec3 col = gold(p - vec2(xc, 0.0), d, s, time * 0.8 - 0.6);
    acc += vec4(col * a, a) * (1.0 - acc.a);
  }
  gl_FragColor = acc;
}`;

/**
 * Suyari-gasumi, the long mist bands of picture scrolls, in gold leaf: strokes laid edge to edge with
 * fingered ends, the leaf giving way to sprinkled dust along one long edge. `cover` 1 lays five bands across
 * the canvas from alternating sides until nothing shows, then drifts them out the far side; 0 slides two
 * bands in to settle as a divider. `time` runs the timelines above. Distances are in units of the canvas
 * height; the dust and the rim in CSS px, `css` of the height each. Premultiplied.
 */
export const kasumiFragment = (cover: 0 | 1): string => `#define COVER ${String(cover)}\n${KASUMI_GLSL}`;
