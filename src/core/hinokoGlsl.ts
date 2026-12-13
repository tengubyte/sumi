/**
 * Embers as short streaks, one quad per ember: `vert` is the ember's index and the quad corner. Positions are
 * in canvas heights, x from 0 to the aspect ratio, y up. Each ember leaves `source` (spread across `spread`
 * of the width), is thrown up hard in a burst, then rises on the heat, swaying in eddies and drifting with
 * `wind`. A share `ashShare` are dark flakes of ash that tumble instead.
 */
export const HINOKO_VERTEX = `
attribute vec3 vert;
uniform vec2 size;
uniform float pixel;
uniform float time;
uniform float seed;
uniform float burst;
uniform vec2 source;
uniform float spread;
uniform float wind;
uniform float ashShare;
varying vec2 corner;
varying float heat;
varying float fade;
varying float ash;
varying float shape;
varying float segment;
float h(float n) {
  vec3 p = fract(vec3(n, seed, n + seed) * vec3(0.1031, 0.11369, 0.13787));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
// The same curl passes through nearby paths. A flake with more inertia
// accelerates slowly and lags behind the lighter flecks.
vec2 place(float id, float age) {
  float aspect = size.x / size.y;
  float mass = h(id + 8.0);
  float phase = h(id + 7.0) * 6.2832;
  float origin = source.x + (h(id + 3.0) - 0.5) * spread;
  float rise = mix(0.49, 0.21, mass) * mix(1.0, 0.62, ash);
  float lift = (1.0 - exp(-age * 2.2)) / 2.2;
  vec2 p = vec2(origin * aspect, source.y);
  p.y += rise * (age + 0.48 * lift);
  p.x += wind * (age - lift) * 1.45;
  if (burst > 0.5) {
    float angle = (h(id + 5.0) - 0.5) * 2.63;
    p += vec2(sin(angle), cos(angle)) * (0.36 + h(id + 6.0) * 1.34) * lift;
    p.y -= 0.076 * mass * age * age;
  }
  float gust = origin * 8.0 + age * 2.8 + 0.82 * sin(phase);
  float twist = age * (4.3 + 2.2 * mass) + phase;
  vec2 curl = vec2(0.1 * sin(gust), 0.038 * cos(gust));
  curl += vec2(0.034 * cos(twist), 0.025 * sin(twist));
  return p + curl * min(age * 1.4, 1.0);
}
void main() {
  float index = vert.x * 29.0;
  float life = mix(2.15, 4.85, h(index + 1.0));
  float tick = time + life * h(index + 2.0);
  float id = index + (burst > 0.5 ? 0.0 : floor(tick / life) * 37.7);
  float age = burst > 0.5 ? time - 0.72 * pow(h(id + 2.0), 2.4) : mod(tick, life);
  float k = age / life;
  ash = step(h(id + 9.0), ashShare);
  shape = h(id + 13.0);
  vec2 pos = place(id, age);
  vec2 vel = (pos - place(id, max(age - 0.04, 0.0))) / 0.04;
  float speed = length(vel);
  vec2 along = speed > 0.0001 ? vel / speed : vec2(0.0, 1.0);
  float radius = mix(0.95, 3.45, pow(h(id + 8.0), 2.6)) * pixel / size.y * mix(1.0, 1.7, ash);
  float len = ash > 0.5 ? radius : max(radius, speed * (0.008 + 0.067 * shape * shape));
  if (ash > 0.5) {
    float spin = age * mix(-3.0, 3.0, h(id + 11.0));
    along = vec2(cos(spin), sin(spin));
  }
  // Room round each ember for its glow.
  float pad = ash > 0.5 ? 1.2 : 5.8;
  corner = vec2(vert.y * (len / radius + pad), vert.z * pad);
  segment = len / radius - 1.0;
  heat = sqrt(max(0.0, 1.0 - k)) * (0.78 + 0.22 * sin(age * mix(9.0, 23.0, h(id + 10.0)) + id));
  // The fire catches over the first second, so a loop does not open on a sky already full of embers.
  fade = step(0.0, age) * step(age, life) * smoothstep(0.0, 0.06, k) * (1.0 - smoothstep(0.7, 1.0, k)) * max(burst, clamp(time, 0.0, 1.0));
  vec2 at = pos + along * vert.y * (len + radius * pad) + vec2(-along.y, along.x) * vert.z * radius * pad;
  gl_Position = vec4(vec2(at.x * size.y / size.x, at.y) * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Light, so it adds up: a hot core and a halo, white-yellow when fresh and red as it cools. Ash covers instead. */
export const HINOKO_FRAGMENT = `
precision highp float;
varying vec2 corner;
varying float heat;
varying float fade;
varying float ash;
varying float shape;
varying float segment;
void main() {
  if (ash > 0.5) {
    float a = atan(corner.y, corner.x);
    float r = length(corner * vec2(1.0, 1.6 + shape));
    float edge = 0.9 + 0.18 * sin(a * 3.0 + shape * 20.0) + 0.1 * sin(a * 7.0 - shape * 9.0);
    float f = (1.0 - smoothstep(edge - 0.4, edge, r)) * fade * 0.5;
    gl_FragColor = vec4(vec3(0.2, 0.18, 0.18) * f, f);
    return;
  }
  float tail = smoothstep(-segment - 1.0, segment + 1.0, corner.x);
  float curve = min(segment * 0.19, 1.45) * (shape - 0.68) * 3.0;
  float width = mix(0.28, 1.0, tail);
  vec2 d = vec2(max(abs(corner.x) - segment, 0.0), corner.y - curve * 4.0 * tail * (1.0 - tail));
  float r2 = dot(d, d);
  float core = exp(-r2 / (width * width)) * (0.16 + 1.5 * tail);
  float glow = exp(-r2 * 0.17) * (0.025 + heat * 0.14) * tail;
  vec3 coal = mix(vec3(0.66, 0.038, 0.008), vec3(1.0, 0.42, 0.04), heat);
  vec3 hot = mix(coal, vec3(1.0, 0.94, 0.59), smoothstep(0.55, 0.92, heat * tail));
  vec3 light = (hot * core + coal * glow) * fade;
  gl_FragColor = vec4(light, light.r);
}`;
