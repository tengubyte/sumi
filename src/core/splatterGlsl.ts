import { NOISE_GLSL } from "./noiseGlsl.js";
import { SPLATTER_TONE_GLSL } from "./splatterToneGlsl.js";

/**
 * Uniforms, washi fibres and the shapes InkDrop's top view draws ink with, in a canvas one unit high (y
 * down). Grounded in how ink lands: a drop that skids leaves its tail on the far side; spikes break into
 * beads about nine radii apart; the small satellites land first and furthest out; water wicks into the
 * fibres as roughly t^0.45 and carries a grey halo past the black. No landing is even: most of the ink goes
 * to a few sides, most spikes and drops are small and a few are big, and the ink dries to more than one tone.
 */
export const SPLATTER_GLSL = `
precision highp float;
uniform vec2 size;
uniform float time;
uniform vec4 drops[3];
uniform vec3 colors[3];
// Radius as a share of the height, the way of travel in radians, and the seed.
uniform vec3 look;
${NOISE_GLSL}
const float TAU = 6.28318;

float expoOut(float x) { x = clamp01(x); return x >= 1.0 ? 1.0 : 1.0 - pow(2.0, -10.0 * x); }
float segment(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp01(dot(pa, ba) / max(dot(ba, ba), 1e-9));
  return length(pa - ba * h) - mix(ra, rb, h);
}
float smin(float a, float b, float k) {
  float h = clamp01(0.5 + 0.5 * (b - a) / k);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec2 turn(vec2 u, float a) { return vec2(u.x * cos(a) - u.y * sin(a), u.x * sin(a) + u.y * cos(a)); }
// The angle of v from dirA, -pi to pi.
float around(vec2 v, float dirA) { return mod(atan(v.y, v.x) - dirA + 3.14159, TAU) - 3.14159; }

// Washi fibres: fine streaks in two directions that trade places across the sheet.
float streaks(vec2 p, vec2 d) {
  vec2 q = vec2(dot(p, d), dot(p, vec2(-d.y, d.x)));
  return noise2(vec2(q.x * 25.0, q.y * 260.0));
}
float fibres(vec2 p) {
  float w = smoothstep(0.3, 0.7, noise2(p * 4.0 + 13.0));
  return 0.7 * mix(streaks(p, vec2(0.8, 0.6)), streaks(p + 3.1, vec2(-0.5, 0.87)), w) + 0.3 * noise2(p * 120.0);
}

// A blot round a circle of radius R: broad lobes and finer scallops.
float blot(vec2 v, float R, float s, float lobes, float scallop) {
  float r = length(v);
  vec2 n = v / max(r, 1e-6);
  return r - R * (1.0 + lobes * (noise2(n * 1.7 + s) - 0.5) + scallop * (noise2(n * 6.0 + s * 3.1) - 0.5));
}

// How much of the ink went the way n points, 0 to 1: a landing throws most of it to two or three sides.
float thrown(vec2 n, float s) {
  return smoothstep(0.25, 0.75, noise2(n * 1.4 + s * 1.9));
}

// Thorns round a rim by direction, 0 to 1: narrow, no two the same height, freq times six of them.
float thorns(vec2 n, float s, float freq) {
  float ridge = 1.0 - abs(2.0 * noise2(n * freq + s) - 1.0);
  return pow(ridge, 5.0) * (0.3 + 0.7 * noise2(n * 3.1 + s + 3.0));
}

// Drops thrown within a cone round dirA, up to two per sector, so a pixel only checks the sectors round its
// own direction. Most are small and a few big, and more of them fall where the ink was thrown; the small
// ones land first and furthest out, and each skids outward, so its tail is on the far side.
float satellites(vec2 v, float R, float s, float sectors, float keep, float nearR, float farR, float big, float age, float dirA, float cone, float px) {
  if (length(v) > R * (farR + 0.8)) return 1e4;
  float width = cone / sectors;
  float k0 = floor((around(v, dirA) + cone * 0.5) / width);
  bool full = cone > 6.2;
  float d = 1e4;
  for (int j = -1; j <= 1; j++) {
    float k = k0 + float(j);
    if (full) k = mod(k + sectors, sectors);
    else if (k < 0.0 || k >= sectors) continue;
    for (int m = 0; m < 2; m++) {
      vec2 id = vec2(k * 1.31 + float(m) * 17.7, s);
      float a = dirA - cone * 0.5 + (k + 0.15 + 0.7 * hash2(id + 0.13)) * width;
      vec2 u = vec2(cos(a), sin(a));
      if (hash2(id + 0.71) > keep * (0.35 + 1.3 * thrown(u, s))) continue;
      float hd = hash2(id + 0.37);
      float hr = hash2(id + 0.59);
      hr *= hr * hash2(id + 0.83);
      float land = 0.02 + 0.14 * hr;
      if (age < land) continue;
      float dist = R * mix(nearR, farR, pow(hd, 1.3));
      float r = max(R * big * (0.1 + 1.3 * hr) * mix(1.0, 0.45, hd), px * 0.7);
      float skid = (0.1 + 2.4 * hd * hd * hd) * smoothstep(land, land + 0.08, age);
      // The tail narrows no faster than the skid is long, or a drop that barely skidded would land as a half moon.
      d = min(d, segment(v, u * dist, u * (dist + r * skid), r, r * (1.0 - 0.7 * min(skid, 1.0))));
    }
  }
  return d;
}

// At most one speck per cell, landing at random in the first fifth of a second.
float specks(vec2 p, float cell, float density, float age, float s, float px) {
  vec2 k = floor(p / cell);
  if (hash2(k + s * 0.37 + 0.5) > density) return 1e4;
  if (age < 0.02 + 0.18 * hash2(k + 2.0)) return 1e4;
  // Anywhere in the cell, or the specks line up in rows; one near the edge loses a sliver.
  vec2 at = (k + 0.1 + 0.8 * vec2(hash2(k + s), hash2(k + s + 8.7))) * cell;
  float h = hash2(k + 1.3);
  return length(p - at) - max(cell * (0.06 + 0.32 * h * h * h), px * 0.75);
}

// Spikes thrown out of a splash, one to a sector reach radii long at most and wide radii thick. Most are
// short and a few long, the longest where the ink was thrown, and the thick ones stop sooner. None runs
// quite through the middle. The long ones pinch off two beads past the tip.
float rays(vec2 v, float d, float R, float s, float count, float reach, float wide, float age, float px) {
  float width = TAU / count;
  float k0 = floor(around(v, 0.0) / width);
  float grow = expoOut((age - 0.03) / 0.16);
  float pinch = smoothstep(0.1, 0.22, age);
  for (int j = -1; j <= 1; j++) {
    float k = mod(k0 + float(j) + count, count);
    vec2 id = vec2(k * 2.17, s);
    float ha = hash2(id + 0.21);
    float hl = hash2(id + 0.47);
    float hw = hash2(id + 0.73);
    float a = (k + 0.1 + 0.8 * ha) * width;
    vec2 u = vec2(cos(a), sin(a));
    vec2 side = vec2(-u.y, u.x);
    float len = R * reach * (0.06 + pow(hl, 2.4)) * (0.25 + 0.75 * thrown(u, s)) * mix(1.0, 0.55, hw) * grow;
    float w = R * wide * (0.25 + 0.75 * hw * hw);
    vec2 root = u * R * 0.45 + side * R * 0.3 * (hash2(id + 0.91) - 0.5);
    vec2 tip = u * (R * 0.8 + len) + side * len * 0.16 * (hash2(id + 0.33) - 0.5);
    d = smin(d, segment(v, root, tip, w, max(w * 0.12, px * 0.45)), R * 0.08);
    if (hl > 0.55) {
      vec2 t = normalize(tip - root);
      d = min(d, length(v - tip - t * 3.0 * w) - 0.6 * w * pinch);
      d = min(d, length(v - tip - t * (5.5 + 3.0 * ha) * w) - 0.35 * w * pinch);
    }
  }
  return d;
}

// How far a run of ink has strayed sideways x radii down its way, in radii: a slow lean one way and a small
// waver on top. lane tells one run from the next.
float meander(float x, float lane) {
  return 0.7 * (noise2(vec2(x * 0.2, lane)) - noise2(vec2(0.0, lane))) + 0.12 * (noise2(vec2(x * 1.3, lane + 9.0)) - 0.5) * smoothstep(0.0, 1.0, x);
}
${SPLATTER_TONE_GLSL}`;

/** Lands each drop and lays its ink over what is already on the paper. */
export const SPLATTER_MAIN = `
void main() {
  vec2 p = vec2(gl_FragCoord.x / size.y, 1.0 - gl_FragCoord.y / size.y);
  float aspect = size.x / size.y;
  float px = 1.0 / size.y;
  float fib = fibres(p);
  vec4 col = vec4(0.0);
  for (int j = 0; j < 3; j++) {
    vec4 d = drops[j];
    if (d.w < 0.5 || time < d.z) continue;
    float a = inkAt(p, vec2(d.x * aspect, d.y), look.x, look.y, look.z + float(j) * 7.3, time - d.z, fib, px);
    col = vec4(colors[j] * a, a) + col * (1.0 - a);
  }
  gl_FragColor = col;
}`;
