import { NOISE_GLSL } from "./noiseGlsl.js";

/** A distant canopy projects overlapping sun discs. Two nearer layers
 * intercept that light with different penumbrae and wind displacement. */
export const KOMOREBI_FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float time;
uniform float seed;
uniform vec2 sun;
uniform vec3 paper;
uniform sampler2D leaves;
${NOISE_GLSL}

// Project in sun coordinates before looking up cells so low angles stretch
// the discs and the spacing together, without cutting off neighbouring discs.
float pinholes(vec2 p, float k) {
  float total = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 cell = floor(p) + vec2(float(x), float(y));
      vec2 h = vec2(hash2(cell + k), hash2(cell + k + 4.3));
      vec2 d = p - cell - 0.1 - 0.8 * h;
      float opening = smoothstep(0.3, 0.79, noise2(cell * 0.27 + vec2(time * 0.19, k)) + h.x * 0.26);
      total += opening * (1.0 - smoothstep(0.1, 0.58, length(d)));
    }
  }
  return total;
}

void main() {
  vec2 p = (vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) - 0.5 * size) / size.y;
  vec2 axis = vec2(cos(sun.x), sin(sun.x));
  float elevation = clamp(sun.y, 0.3, 1.5);
  vec2 shift = axis * cos(elevation) / sin(elevation);
  vec2 projected = p - axis * dot(axis, p) * (1.0 - sin(elevation)) * 0.72;
  float wave = sin(3.6 * p.x + 2.3 * p.y - time * 1.3);
  vec2 gust = vec2(wave, sin(time * 0.93 + 4.2 * p.y)) * 0.017;
  vec2 flutter = vec2(sin(22.0 * p.y + time * 2.1), cos(16.0 * p.x - time * 2.5)) * 0.004;
  // Mip bias widens the penumbra with height above the paper.
  float bias = log2(size.y / 480.0);
  vec2 nearUV = (projected - 0.046 * shift + gust + flutter) * 0.62 + 0.51;
  vec2 farUV = (projected - 0.13 * shift + 1.8 * gust - flutter) * 0.92 + 0.17;
  float nearShade = texture2D(leaves, nearUV, bias + 1.45).a;
  float farShade = texture2D(leaves, farUV, bias + 3.5).a;
  vec2 sky = projected - shift * 0.19 - gust * 2.1;
  float gap = fbm(sky * 3.5 + seed);
  float sunlit = smoothstep(0.28, 0.72, gap);
  float spots = pinholes(sky * 10.0, seed + 8.0);
  float light = (0.18 + sunlit * 0.86 + spots * 0.6) * (1.0 - 0.82 * farShade) * (1.0 - 0.86 * nearShade);
  vec3 cool = paper * vec3(0.23, 0.34, 0.32);
  vec3 warm = paper * mix(vec3(1.19, 0.88, 0.52), vec3(1.12, 1.09, 0.91), sin(elevation));
  vec3 halfTone = paper * vec3(0.68, 0.73, 0.55);
  vec3 color = mix(cool, halfTone, smoothstep(0.0, 0.55, light));
  color = mix(color, warm, smoothstep(0.36, 1.1, light));
  color *= 0.977 + 0.046 * noise2(gl_FragCoord.xy * 0.64);
  gl_FragColor = vec4(min(color, vec3(1.0)), 1.0);
}`;
