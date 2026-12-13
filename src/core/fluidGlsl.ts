import { NOISE_GLSL } from "./noiseGlsl.js";

// Stable fluids (Stam 1999) for the side view. Each pass reads its four neighbours, a texel apart.
export const FLUID_VERTEX = `
attribute vec2 corner;
uniform vec2 texel;
varying vec2 uv, l, r, t, b;
void main() {
  uv = corner * 0.5 + 0.5;
  l = uv - vec2(texel.x, 0.0);
  r = uv + vec2(texel.x, 0.0);
  t = uv + vec2(0.0, texel.y);
  b = uv - vec2(0.0, texel.y);
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const HEAD = `
precision highp float;
varying vec2 uv, l, r, t, b;
`;

/** Carries a field along the water's velocity, in canvas heights per second, by tracing each cell back. */
export const ADVECT = `${HEAD}
uniform sampler2D vel, src;
uniform float dt, decay, aspect;
void main() {
  vec2 v = texture2D(vel, uv).xy;
  vec2 stepSize = dt * vec2(1.0 / aspect, 1.0);
  vec2 mid = texture2D(vel, uv - 0.5 * stepSize * v).xy;
  gl_FragColor = decay * texture2D(src, uv - stepSize * mid);
}`;

export const CURL = `${HEAD}
uniform sampler2D vel;
uniform float h;
void main() {
  float c = texture2D(vel, r).y - texture2D(vel, l).y - texture2D(vel, t).x + texture2D(vel, b).x;
  gl_FragColor = vec4(c / (2.0 * h), 0.0, 0.0, 1.0);
}`;

/**
 * Vorticity confinement, eps h (N x w), puts back the small swirls the coarse grid smears away. Ink is
 * heavier than water and sinks where it gathers; that pull on uneven ink grows the caps and fingers.
 */
export const FORCE = `${HEAD}
uniform sampler2D vel, curl, ink;
uniform float dt, eps, sink, h;
void main() {
  float c = texture2D(curl, uv).x;
  vec2 n = vec2(abs(texture2D(curl, t).x) - abs(texture2D(curl, b).x), abs(texture2D(curl, r).x) - abs(texture2D(curl, l).x));
  n /= length(n) + 1e-4;
  vec2 v = texture2D(vel, uv).xy + dt * eps * h * c * vec2(n.x, -n.y);
  v.y -= dt * sink * texture2D(ink, uv).a;
  gl_FragColor = vec4(v, 0.0, 1.0);
}`;

/** The walls reflect the flow, so no water leaves the canvas. */
export const DIVERGENCE = `${HEAD}
uniform sampler2D vel;
uniform float h;
void main() {
  vec2 c = texture2D(vel, uv).xy;
  float L = l.x < 0.0 ? -c.x : texture2D(vel, l).x;
  float R = r.x > 1.0 ? -c.x : texture2D(vel, r).x;
  float T = t.y > 1.0 ? -c.y : texture2D(vel, t).y;
  float B = b.y < 0.0 ? -c.y : texture2D(vel, b).y;
  gl_FragColor = vec4((R - L + T - B) / (2.0 * h), 0.0, 0.0, 1.0);
}`;

export const JACOBI = `${HEAD}
uniform sampler2D p, div;
uniform float h;
void main() {
  float s = texture2D(p, l).x + texture2D(p, r).x + texture2D(p, t).x + texture2D(p, b).x;
  gl_FragColor = vec4((s - h * h * texture2D(div, uv).x) * 0.25, 0.0, 0.0, 1.0);
}`;

/** Takes the pressure gradient off, which leaves water that neither bunches nor thins. */
export const PROJECT = `${HEAD}
uniform sampler2D p, vel;
uniform float h;
void main() {
  vec2 g = vec2(texture2D(p, r).x - texture2D(p, l).x, texture2D(p, t).x - texture2D(p, b).x) / (2.0 * h);
  gl_FragColor = vec4(texture2D(vel, uv).xy - g, 0.0, 1.0);
}`;

/** Adds a soft, uneven blob: ink as premultiplied colour with its amount in alpha, or a push of velocity. */
export const SPLAT = `${HEAD}
${NOISE_GLSL}
uniform sampler2D src;
uniform vec2 at;
uniform float aspect, radius, rough, seed;
uniform vec4 add;
void main() {
  vec2 e = uv - at;
  e.x *= aspect;
  float g = exp(-dot(e, e) / (radius * radius));
  // Velocity impulses stay Gaussian. Pigment forms a scalloped ring, a
  // translucent outer wash and a slender, tapering wake above the head.
  if (rough > 0.0) {
    vec2 q = e / radius;
    float grain = fbm(q * 3.5 + seed);
    float theta = atan(q.y, q.x + 0.00001);
    float ring = length(q * vec2(0.88, 1.18)) + rough * (grain - 0.5) * 0.52;
    float rim = exp(-14.0 * (ring - 0.79) * (ring - 0.79));
    float folds = 0.68 + 0.32 * cos(theta * 7.0 + seed + 3.0 * grain);
    float thread = q.x + 0.1 * sin(3.0 * q.y + seed);
    float wake = exp(-15.0 * thread * thread - 0.45 * q.y * q.y) * smoothstep(0.0, 0.6, q.y);
    g = 0.53 * g + rim * folds + 0.11 * exp(-0.38 * ring * ring) + 0.49 * wake;
  }
  gl_FragColor = texture2D(src, uv) + add * g;
}`;

/**
 * Ink to premultiplied colour: thick ink is near opaque, a thin wash lets the page through. Ink that
 * reaches the walls fades out over the last few pixels, so the water reads as wider than the canvas.
 */
export const SHOW = `${HEAD}
uniform sampler2D ink;
uniform float strength, aspect;
void main() {
  // Neighbouring layers of suspended pigment soften the body without
  // losing the high-density thread at a fold.
  vec2 offset = vec2(0.004 / aspect, 0.003);
  vec4 body = texture2D(ink, uv);
  vec4 wash = texture2D(ink, uv + offset) + texture2D(ink, uv - offset);
  offset.x *= -1.0;
  wash += texture2D(ink, uv + offset) + texture2D(ink, uv - offset);
  vec4 i = body * 0.9 + wash * 0.025;
  float ridge = abs(body.a - 0.25 * wash.a);
  float d = max(i.a, 0.0);
  float wall = min(min(uv.x, 1.0 - uv.x) * aspect, min(uv.y, 1.0 - uv.y));
  float a = (1.0 - exp(-strength * (d + 0.12 * sqrt(d) + 1.65 * ridge))) * smoothstep(0.0, 0.06, wall);
  gl_FragColor = vec4(clamp(i.rgb / max(d, 1e-4), 0.0, 1.0) * a, a);
}`;
