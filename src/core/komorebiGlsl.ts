import { NOISE_GLSL } from "./noiseGlsl.js";

/**
 * Sunlight through swaying leaves on paper. Each gap in a high leaf layer is a pinhole, so the light it lets
 * through is an image of the sun: a disk whose size depends only on how high the layer is, never on the gap;
 * a wider gap only makes it brighter. Leaves close to the paper are too near for that and throw light in the
 * ragged shapes of their gaps. A low sun stretches all of it along its azimuth, and higher layers shift
 * further, so moving the sun slides the layers past each other. `sun` is (azimuth, elevation) in radians.
 */
export const KOMOREBI_FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float time;
uniform float seed;
uniform vec2 sun;
uniform vec3 paper;
${NOISE_GLSL}
// Light from one layer: open gaps on a jittered grid of cells, each throwing a disk of radius r stretched
// by 'stretch' along 'along'. Wind sways each gap round its place and opens and shuts it.
float layer(vec2 p, float cell, float r, float k, vec2 along, float stretch, float dense) {
  vec2 n = floor(p / cell);
  float light = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 o = n + vec2(float(i), float(j));
      vec2 h = vec2(hash2(o + k), hash2(o + k + 7.1));
      vec2 sway = 0.12 * vec2(sin(time * (0.6 + 0.5 * h.x) + h.y * 6.28), cos(time * (0.45 + 0.4 * h.y) + h.x * 6.28));
      vec2 c = (o + 0.2 + 0.6 * h + sway) * cell;
      float gust = noise2(o * 0.55 + vec2(time * 0.3, k * 3.0));
      float flutter = 0.18 * sin(time * (1.1 + 1.6 * h.x) + h.y * 20.0);
      float open = smoothstep(0.42 + 0.45 * dense, 0.6 + 0.35 * dense, gust + flutter);
      if (open <= 0.0) continue;
      vec2 v = p - c;
      vec2 q = vec2(dot(v, along) / stretch, dot(v, vec2(-along.y, along.x)));
      // The sun's own rim is sharp; a wide gap blurs it a little.
      light += open * smoothstep(r * 0.04 * (0.5 + open) + 0.002, -0.001, length(q) - r);
    }
  }
  return light;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size.y;
  vec2 along = vec2(cos(sun.x), sin(sun.x));
  float el = clamp(sun.y, 0.3, 1.5);
  float stretch = min(1.0 / sin(el), 2.2);
  float shift = cos(el) / sin(el);
  // Where the canopy is dense fewer gaps open; the density drifts slowly.
  float dense = fbm(p * 1.3 + vec2(time * 0.02, seed));
  float l1 = layer(p - along * shift * 0.07, 0.07, 0.023, seed + 11.0, along, stretch, dense);
  float l2 = layer(p - along * shift * 0.11, 0.12, 0.04, seed + 23.0, along, stretch, dense);
  vec2 nq = vec2(dot(p, along) / stretch, dot(p, vec2(-along.y, along.x)));
  vec2 wind = 0.012 * vec2(sin(time * 0.8 + nq.y * 3.0), cos(time * 0.65 + nq.x * 2.0));
  float leaves = fbm(nq * 11.0 + wind * 11.0 + seed + 40.0) + 0.05 * sin(time * 1.2 + nq.x * 23.0);
  float near = smoothstep(0.64, 0.65, leaves - 0.1 * dense);
  // Light through the higher layers has also passed the lower leaves, so it is fainter.
  float light = 1.0 - exp(-(1.4 * near + 1.7 * l1 + 1.3 * l2) * 1.8);
  // In the shade the paper is cool and green, with soft blots where whole branches block more.
  float branch = smoothstep(0.35, 0.75, fbm(p * 2.2 + vec2(sin(time * 0.15), cos(time * 0.12)) * 0.3 + seed + 4.0));
  vec3 shade = paper * mix(vec3(0.6, 0.64, 0.6), vec3(0.5, 0.54, 0.51), branch);
  vec3 col = mix(shade, paper * vec3(1.05, 1.0, 0.86), light);
  col *= 0.97 + 0.05 * noise2(gl_FragCoord.xy * 0.6);
  gl_FragColor = vec4(min(col, vec3(1.0)), 1.0);
}`;
