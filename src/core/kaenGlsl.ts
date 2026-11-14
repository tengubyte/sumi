import { NOISE_GLSL } from "./noiseGlsl.js";

/**
 * Fire as the Blue Fudo of Shoren-in paints it, with the banding of the Heiji scroll's burning palace. The
 * flame is not a filled shape with an outline. It is plumes of strands, like hair in a wind: each strand has
 * a pale middle that shades to red at its sides, the strands of a plume part as they rise and end in points
 * of their own, and the whole fire leans one way. Three sheets of plumes stand one behind another, the back
 * ones taller and redder, so red shows between the strands of the front ones. The strands stream upward and
 * waver, and a few slow whorls curl them, as the eddies at the root of a painted plume do.
 *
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
// there would grow faster across the sheet than the sheet is wide and fold the strands over each other.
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
    float cyc = t * 0.16 + fi / 6.0 + seed * 0.37;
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

// One sheet of the fire at a pixel up shares of the sheet's height above the fuel. lean is how far the wind
// carries the top of the sheet sideways, count how many strands lie side by side in one unit across, and
// depth 0 for the front sheet and 1 for the back.
vec4 sheet(vec2 w, float up, float k, float t, float ls, float lean, float count, float depth) {
  float y = w.y * k;
  float bent = above * pow(min(up, 1.4), 1.3);
  float sway = noise2(vec2(w.x * k * 1.3 + ls, y * 0.7 - t * 0.4));
  // The place across the sheet that a strand keeps to. The wind carries it aside and it wavers, both more
  // the higher it is, so a strand leans, runs in waves and curls at its tip.
  float x = w.x * k - lean * bent + (0.08 + 0.5 * bent) * (2.0 * sway - 1.0) + 0.03 * (0.3 + bent) * sin(y * 15.0 - t * 3.5 + 6.0 * noise2(vec2(w.x * k * 4.0 - ls, y * 1.5)));
  // How high the plumes reach here: the ridges of a noise that streams upward, broad ones and lesser ones
  // between, taller in some stretches of the sheet than in others.
  float n1 = abs(2.0 * noise2(vec2(x * 2.0 + ls, y * 0.8 - t * 0.6)) - 1.0);
  float r1 = 1.0 - min(1.9 * n1, 1.0);
  float r2 = 1.0 - min(2.2 * abs(2.0 * noise2(vec2(x * 5.0 + ls * 2.0, y * 1.6 - t * 1.1)) - 1.0), 1.0);
  float tall = 0.45 + 0.55 * noise2(vec2(x * 1.6 + ls * 3.0, t * 0.3 - y * 0.25));
  float top = 0.12 + 0.1 * sway + tall * (pow(r1, 1.4) + 0.3 * pow(r2, 1.8) + 0.1 * (1.0 - n1));
  // The strand this pixel lies in, and where across it, -0.5 to 0.5. Each strand ends at its own height,
  // which flickers, and narrows to a point there, so a plume frays at the top like a feather. Low down the
  // strands are wide enough to touch.
  float s = x * count;
  float id = floor(s);
  float f = fract(s) - 0.5;
  float own = hash2(vec2(id, ls));
  float h = top * (0.8 + 0.2 * own + 0.15 * noise2(vec2(id * 3.7 + ls, t * 1.4)));
  float wide = 0.8 * pow(clamp01(1.0 - up / max(h, 1e-3)), 0.6);
  float a = clamp01((wide - abs(f)) / max(fwidth(s), 1e-4) + 0.4 * (fibre - 0.5) + 0.5) * smoothstep(0.02, 0.07, wide);
  // Across a strand: a pale middle, set toward the windward side, shading to red and then to a dark edge.
  // One strand in five is red all through, the roots are redder than the tips, and so are the sheets behind.
  float g = f / clamp(wide, 1e-3, 0.5);
  float pale = 1.0 - smoothstep(0.5, 1.0, abs(g + 0.15 * wind));
  pale *= (0.45 + 0.55 * step(0.2, fract(own * 7.3))) * (0.7 + 0.3 * smoothstep(0.0, 0.3, up)) * (1.0 - 0.25 * depth);
  vec3 col = mix(cBody, cHot, pale * (1.0 - 0.3 * depth));
  col = mix(col, cEdge, min(smoothstep(0.8, 1.0, abs(g)) * 0.55 + 0.12 * depth, 1.0));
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
    float tall = R * mix(0.62, 1.3, depth);
    // A strand is about 12 CSS px wide, whatever the size of the fire.
    float count = clamp(m / pixel / kk / 12.0, 8.0, 32.0);
    vec4 one = sheet(w + vec2(depth * 0.37, 0.0), d / tall, kk, time * mix(1.15, 0.9, depth), seed + depth * 17.3, wind * (0.5 + 0.5 * shaped) * tall * kk, count, depth);
    fire = one + fire * (1.0 - one.a);
  }
  vec4 art = shaped > 0.5 ? texture2D(front, inSquare(p)) : vec4(0.0);
  gl_FragColor = art + fire * (1.0 - art.a);
}`;
