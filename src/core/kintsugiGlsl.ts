import { NOISE_GLSL } from "./noiseGlsl.js";

export const KINTSUGI_SECONDS = 3.4;

/** A through-fracture and branching repairs in warped ceramic coordinates.
 * The same distance field drives the initial separation, lacquer and metal. */
export const KINTSUGI_FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float css;
uniform float time;
uniform float seed;
uniform vec2 impact;
uniform sampler2D image;
${NOISE_GLSL}

// A crease bends at irregular intervals. Subtract the origin so that all
// branches meet the parent seam at precisely their attachment point.
float bend(float x, float id) {
  float broad = noise2(vec2(x * 4.7 + 0.45, id)) - noise2(vec2(0.45, id));
  float fine = noise2(vec2(x * 22.0, id + 5.0)) - noise2(vec2(0.0, id + 5.0));
  return 0.175 * broad + 0.036 * fine;
}

// x is signed distance, y is local thickness, z is travel along the seam.
vec3 joinSeam(vec3 a, vec3 b, float width) {
  return abs(a.x) - a.y * width < abs(b.x) - b.y * width ? a : b;
}
vec3 repair(vec2 q, float w) {
  float id = seed + 4.1;
  vec3 seam = vec3(q.y - bend(q.x, id), 1.0, abs(q.x));
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    float root = i == 0 ? 0.0 : (k - 1.7) * 0.37 + 0.09 * hash2(vec2(seed, k));
    vec2 v = q - vec2(root, bend(root, id));
    float side = mod(k, 2.0) * 2.0 - 1.0;
    float tilt = 1.07 + 0.95 * hash2(vec2(seed, k + 7.0));
    vec2 dir = vec2(cos(tilt), sin(tilt) * side);
    vec2 n = vec2(-dir.y, dir.x);
    float along = dot(v, dir);
    float across = dot(v, n);
    if (along < 0.0) continue;
    float s = seed + 13.0 * k;
    float width = (0.82 - k * 0.1) * (1.0 - 0.62 * smoothstep(0.12, 0.78, along));
    float d = across - bend(along, s);
    seam = joinSeam(seam, vec3(d, width, abs(root) + along), w);
    // A short offshoot tapers back into the glaze.
    float fork = 0.13 + hash2(vec2(k, seed)) * 0.14;
    float x = along - fork;
    if (x > 0.0 && x < 0.23) {
      float twig = across - bend(fork, s) + x * side * 1.29 + bend(x, s + 9.0) * 0.57;
      seam = joinSeam(seam, vec3(twig, 0.44 * (1.0 - smoothstep(0.0, 0.23, x)), abs(root) + along), w);
    }
  }
  return seam;
}

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  vec2 aspect = vec2(size.x / size.y, 1.0);
  vec2 p = vec2(uv.x, 1.0 - uv.y) * aspect;
  vec2 rel = p - impact * aspect;
  float small = 1.0 / size.y;
  float a = 0.32 + 0.46 * hash2(vec2(seed, 1.1));
  vec2 dir = vec2(cos(a), -sin(a));
  vec2 q = vec2(dot(rel, dir), dot(rel, vec2(-dir.y, dir.x)));
  q += 0.013 * warp2(p * 33.0 + seed) + 0.003 * (noise2(p * 175.0) - 0.5);
  float chip = smoothstep(0.48, 0.79, fbm(p * 13.0 + seed));
  float width = css * (1.68 + 3.7 * chip + 0.86 * noise2(q * 17.0));
  vec3 seam = repair(q, width);
  float travel = clamp01(seam.z / length(aspect));
  float broken = smoothstep(0.0, 0.055, time - 0.28 * travel);
  float open = broken * (1.0 - smoothstep(0.25, 0.82, time));
  float lacquer = smoothstep(0.72, 0.91, time - 0.67 * travel);
  float gold = smoothstep(1.43, 1.67, time - 0.85 * travel + 0.069 * noise2(p * 25.0));
  float w = width * seam.y * (1.0 + 0.68 * open);
  float d = abs(seam.x);
  float mask = broken * (1.0 - smoothstep(w - small, w + small, d)) * clamp01(w / small);
  vec2 shift = vec2(sin(time * 84.0), cos(time * 65.0)) * 0.008 * open;
  vec4 src = texture2D(image, uv + shift);
  float ridge = seam.x / max(w, small);
  float grain = hash2(floor(gl_FragCoord.xy) + seed);
  float foil = 0.53 + 0.28 * sin(13.0 * q.x + 5.0 * q.y + seed) + 0.37 * (grain - 0.5);
  float reflect = exp(-pow(abs(ridge + 0.28) * 3.1, 2.0));
  float sweep = (p.x + p.y * 0.32) / (aspect.x + 0.32) - (time - 2.14) * 1.1;
  float flash = exp(-sweep * sweep * 240.0);
  vec3 metal = mix(vec3(0.58, 0.31, 0.055), vec3(1.0, 0.81, 0.28), clamp01(foil));
  metal += vec3(0.5, 0.49, 0.38) * (0.73 * reflect + flash * (0.55 + grain));
  vec3 base = mix(src.rgb * 0.1, vec3(0.39, 0.07, 0.023), lacquer);
  vec3 fill = mix(base, metal, gold * (1.0 - smoothstep(0.77, 1.13, abs(ridge))));
  float shadow = broken * 0.35 * (1.0 - smoothstep(w, w + 2.6 * css, d));
  vec3 result = mix(src.rgb * (1.0 - shadow), fill, mask);
  gl_FragColor = vec4(result * src.a, src.a);
}`;
