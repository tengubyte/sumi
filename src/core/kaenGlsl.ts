import { NOISE_GLSL } from "./noiseGlsl.js";

/**
 * Three washes share an updraft. A dark, high veil behind the flame shows through gaps
 * between the vermilion tongues and the pale, fast-moving cores.
 * Positions are in shares of the shorter side, y up. The fuel is the bottom edge, or with `shaped` a character
 * or picture, drawn in the `front` texture, whose distance field sits in the `field` texture's red channel.
 */
export const KAEN_FRAGMENT = `#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform vec2 size;
uniform float pixel;
uniform float time;
uniform float grow;
uniform float shaped;
uniform float reach;
uniform float fieldReach;
uniform float seed;
uniform vec4 whorlBox;
uniform vec3 cEdge;
uniform vec3 cBody;
uniform vec3 cHot;
uniform sampler2D front;
uniform sampler2D field;
${NOISE_GLSL}

// Where p falls in the art's square, which is centred on the canvas with the shorter side as its side. The
// textures' first row is the square's top.
vec2 inSquare(vec2 p) {
  vec2 uv = p - (size / min(size.x, size.y) - 1.0) * 0.5;
  return vec2(uv.x, 1.0 - uv.y);
}

float source(vec2 p) {
  if (shaped < 0.5) return max(p.y - 0.02, 0.0);
  vec2 uv = inSquare(p);
  // Past the square's sides the field keeps growing with the distance to them, instead of repeating its edge.
  return texture2D(field, uv).r * fieldReach + length(uv - clamp(uv, 0.0, 1.0));
}

// How far the fuel is straight below this pixel, 0 to 1. Beside the fuel the flames stand upright: a lean
// there would grow faster across the sheet than the sheet is wide and fold the plumes over each other.
float above;

// Fire climbs: fuel straight below counts at under half its distance, fuel beside or above at more than
// its distance. The direction comes from the field's gradient, taken over a wide step so the field's 8-bit
// levels do not shake it, and fades out toward the field's reach, where it flattens.
float lifted(vec2 p) {
  above = 1.0;
  if (shaped < 0.5) return source(p);
  float d = source(p);
  float h = 0.03;
  vec2 g = vec2(source(p + vec2(h, 0.0)) - source(p - vec2(h, 0.0)), source(p + vec2(0.0, h)) - source(p - vec2(0.0, h)));
  float gy = g.y / max(length(g), 1e-4);
  float below = smoothstep(0.0, 1.0, gy);
  below *= 1.0 - smoothstep(0.7, 0.95, d / fieldReach);
  above = below;
  return d * mix(mix(4.0, 2.3, clamp01(gy + 1.0)), 0.45, below);
}

// The grain of the paper at this pixel, and the way the wind blows: 1 to the right, -1 to the left.
float fibre;
float wind;

// Whorls rise through the fire and turn the flow round them for a while, as the curls in a painted flame do.
vec2 swirl(vec2 p, float t) {
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float cyc = t * 0.28 + fi / 6.0 + seed * 0.37;
    float n = floor(cyc);
    float f = fract(cyc);
    vec2 c = vec2(mix(whorlBox.x, whorlBox.z, hash2(vec2(n * 1.7, fi + seed))), mix(whorlBox.y, whorlBox.w, f));
    vec2 q = p - c;
    float r = (0.06 + 0.04 * hash2(vec2(fi, n + seed))) * min(1.0, reach / 0.5);
    float a = (hash2(vec2(n, fi * 3.1)) < 0.5 ? -1.0 : 1.0) * 2.2 * sin(3.14159 * f) * exp(-dot(q, q) / (r * r));
    p = c + vec2(cos(a) * q.x - sin(a) * q.y, sin(a) * q.x + cos(a) * q.y);
  }
  return p;
}

// Trace the rising pigment back towards its source. Large folds pull the whole
// tongue sideways, finer eddies eat into the edges and pinch off the tips.
vec4 sheet(vec2 w, float up, float k, float t, float ls, float lean, float depth) {
  vec2 p = w * k;
  float lift = min(up, 1.5);
  float bend = above * lift;
  p.x -= lean * bend * 0.68;
  vec2 flow = vec2(p.x * 3.4 + ls, p.y * 2.8 - t * 1.25);
  float curl = noise2(flow) - 0.5;
  float fold = noise2(flow * 2.12 + curl * 1.7 + ls) - 0.5;
  p.x += (0.06 + bend * 0.48) * curl + (0.03 + lift * 0.11) * fold;
  vec2 q = vec2(p.x * 5.2 + ls, p.y * 2.4 - t * 1.08);
  float plume = noise2(q);
  float split = noise2(q * vec2(2.63, 1.83) + 2.3 * fold);
  float licks = noise2(q * 5.7 + curl * 3.0);
  float height = 0.026 + 0.91 * plume * plume + 0.34 * split * split + 0.18 * licks;
  float density = height - up * (1.08 + 0.36 * fold) + 0.027 * (fibre - 0.5);
  float aa = clamp(fwidth(density), 0.012, 0.06);
  float body = smoothstep(-aa, aa + 0.048, density);
  float haze = 0.19 * smoothstep(-0.19, 0.07, density);
  float a = mix(haze, 1.0, body * (0.97 - 0.14 * depth));
  float heat = clamp01(0.19 + density * 1.15 + (split - 0.5) * 0.29 - depth * 0.32);
  vec3 col = mix(cEdge, cBody, smoothstep(-0.11, 0.36, heat + density * 0.23));
  col = mix(col, cHot, smoothstep(0.34, 0.96, heat));
  col *= 0.95 + 0.1 * fibre;
  return vec4(col * a, a);
}

void main() {
  float m = min(size.x, size.y);
  vec2 p = gl_FragCoord.xy / m;
  float R = max(reach * grow, 1e-3);
  float d = lifted(p);
  vec2 w = swirl(p, time);
  // A lower fire has narrower plumes and sways less, so plumes keep their proportions.
  float k = clamp(0.55 / reach, 0.8, 4.6);
  fibre = noise2(gl_FragCoord.xy / pixel * vec2(0.9, 0.35));
  wind = hash2(vec2(seed, 7.0)) < 0.5 ? -1.0 : 1.0;
  vec4 fire = vec4(0.0);
  // Back to front: each sheet is lower, finer and quicker than the one behind it.
  for (int i = 0; i < 3; i++) {
    float depth = 1.0 - 0.5 * float(i);
    float kk = k * mix(1.4, 1.0, depth);
    float tall = R * mix(0.64, 1.29, depth);
    vec4 one = sheet(w + vec2(depth * 0.37, 0.0), d / tall, kk, time * mix(1.15, 0.9, depth), seed + depth * 17.3, wind * (0.5 + 0.5 * shaped) * tall * kk, depth);
    fire = one + fire * (1.0 - one.a);
  }
  vec4 art = shaped > 0.5 ? texture2D(front, inSquare(p)) : vec4(0.0);
  gl_FragColor = art + fire * (1.0 - art.a);
}`;
