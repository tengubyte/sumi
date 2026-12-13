import { NOISE_GLSL } from "./noiseGlsl.js";

/**
 * A wide flat brush (hake) dragged along `angle`. `kind` 0 keeps `image` on one side of a brushed edge
 * at `line`, 1 keeps it inside a band `width` wide, and 2 lays a band of `color`. Bristles leave streaks
 * along the travel, the edges break into dry gaps, each bristle tip ends at its own length at the head,
 * and the brush runs dry toward the end. Lengths are in units of the canvas's shorter side; single hairs
 * are in CSS px, `pixel` device px each, so they never alias into dotted lines.
 */
export const HAKE_FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float pixel;
uniform float progress;
uniform float seed;
uniform float kind;
uniform float flip;
uniform float angle;
uniform float line;
uniform float width;
uniform float bend;
uniform float streaks;
uniform vec3 color;
uniform sampler2D image;
${NOISE_GLSL}
float fbm3(vec2 p) {
  return 0.57 * noise2(p) + 0.29 * noise2(p * 2.03 + 1.7) + 0.14 * noise2(p * 4.1 + 9.2);
}
void main() {
  float m = min(size.x, size.y);
  vec2 p = (gl_FragCoord.xy - size * 0.5) / m;
  vec2 dir = vec2(cos(angle), sin(angle));
  float u = dot(p, dir);
  float v = dot(p, vec2(-dir.y, dir.x)) + bend * u * u;
  vec2 h = size * 0.5 / m;
  float span = abs(h.x * dir.x) + abs(h.y * dir.y);

  float travel = clamp01(0.5 + u / (2.0 * span));
  float pressure = sin(3.14159 * travel);
  float wave = fbm3(vec2(u * 2.7, seed)) - 0.5;
  float drift = 0.032 * wave + 0.021 * sin(u * 4.5 + seed);
  float offset = v - line + drift;
  float halfWidth = max(0.001, width * 0.5);
  // The outer bundles splay under pressure and gather as the hand lifts.
  float sweep = kind < 0.5 ? 0.051 : halfWidth * 0.22;
  float drag = sweep * (pressure - 0.53 + wave);
  float d = kind < 0.5 ? flip * offset + drag : halfWidth - abs(offset) + drag;
  float fringe = kind < 0.5 ? 0.14 : min(0.13, halfWidth * 0.56);
  float margin = 1.0 - smoothstep(-fringe, fringe, d);
  float lane = kind < 0.5 ? offset + flip * drag : offset * halfWidth / max(0.001, halfWidth + drag);
  float vp = lane * m / pixel;
  float split = noise2(vec2(u * 1.72 + seed, vp / 11.0));
  float hair = noise2(vec2(u * 3.7, vp * 0.52 + seed));
  float tooth = noise2(gl_FragCoord.xy / pixel * 0.81);
  float load = 0.51 * split + 0.38 * hair + 0.11 * tooth;
  float dry = smoothstep(0.52, 0.99, travel);
  float need = margin * 0.88 + dry * (0.13 + 0.21 * margin);
  float paint = smoothstep(need - 0.095, need + 0.095, load);
  paint *= smoothstep(-fringe, -0.1 * fringe, d);
  // Fine broken hairs beyond the loaded edge.
  float loose = smoothstep(0.65, 0.84, hair) * smoothstep(0.41, 0.71, split);
  paint = max(paint, loose * smoothstep(-1.4 * fringe, 0.0, d));

  // A tilted ferrule leads in the middle, then separates into bundles.
  float t = clamp01(progress);
  float head = mix(-span - 0.36, span + 0.36, t * t * (3.0 - 2.0 * t));
  float rake = 0.14 * (noise2(vec2(vp / 18.0, seed)) - 0.5) + 0.09 * (hair - 0.5);
  float tip = head + rake - 0.12 * margin + 0.07 * sin(v * 5.0 + seed);
  float reached = smoothstep(0.0, 1.5 / m, tip - u);
  float a = paint * reached;
  if (kind > 0.5 && width <= 0.0) a = 0.0;

  if (kind < 1.5) {
    vec4 picture = texture2D(image, gl_FragCoord.xy / size);
    // White streaks laid over the picture near its edge, as from a second brush loaded with white.
    float white = smoothstep(0.58, 0.84, hair * 0.58 + split * 0.42);
    white *= (1.0 - smoothstep(0.0, 0.35, d)) * streaks;
    float wet = 1.0 - smoothstep(0.0, 0.07, tip - u);
    picture.rgb *= 1.0 - 0.21 * wet;
    gl_FragColor = vec4(mix(picture.rgb, vec3(picture.a), white * 0.92), picture.a) * a;
  } else {
    // Bristles carrying more paint lay it on darker, and it pools along the edges.
    float shade = 0.67 + 0.44 * load + 0.11 * tooth - 0.18 * margin;
    a *= 1.0 - dry * (1.0 - smoothstep(0.12, 0.48, load));
    gl_FragColor = vec4(color * shade, 1.0) * a;
  }
}`;
