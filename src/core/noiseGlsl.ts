/** Hash, value noise and fractal noise shared by the seal, drop and transition shaders. */
export const NOISE_GLSL = `
float hash2(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise2(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}
float clamp01(float x) {
  return clamp(x, 0.0, 1.0);
}
// A push of up to half a unit either way that changes slowly across p. Added to the coordinates a shape is
// drawn in, it bends the shape out of its circle or its straight line.
vec2 warp2(vec2 p) {
  return vec2(fbm(p), fbm(p + vec2(5.2, 1.3))) - 0.5;
}
`;
