import { NOISE_GLSL } from "./noiseGlsl.js";

/**
 * Senko hanabi, a hand-held sparkler, as a loader. `progress` runs its stages: tsubomi (the molten bead
 * swells), botan (a few strong sparks pop), matsuba (sparks fork again and again like pine needles), yanagi
 * (long thin sparks droop like willow) and chirigiku (single sparks drop off and the bead dims). `fall` counts
 * the seconds since it finished, when the bead drops; below 0 it hangs. Each spark is a molten droplet that
 * bursts as a gas bubble grows inside it, so its path forks into two finer ones, up to three times. Lines are
 * in CSS px, `css` of the height each. Light on a transparent canvas, for a dark page.
 */
export const SENKO_FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float css;
uniform float time;
uniform float seed;
uniform float progress;
uniform float fall;
${NOISE_GLSL}
const float TAU = 6.28318;
const float SECTORS = 12.0;
const float SLOT = 0.1;
// How long the eye keeps a streak behind a spark's head.
const float PERSIST = 0.05;

float segH(vec2 p, vec2 a, vec2 b) {
  vec2 ba = b - a;
  return clamp01(dot(p - a, ba) / max(dot(ba, ba), 1e-9));
}
vec2 turn(vec2 u, float a) { return vec2(u.x * cos(a) - u.y * sin(a), u.x * sin(a) + u.y * cos(a)); }
float stage(float a, float b) { return smoothstep(a - 0.03, a + 0.03, progress) * (1.0 - smoothstep(b - 0.03, b + 0.03, progress)); }

// Sparks round the bead. Each sector of directions fires at most once a slot, with a chance set by the stage,
// and a pixel looks only at its own sector and the two beside it, over the last three slots.
vec3 sparks(vec2 p, vec2 bead, float px, float done) {
  float botan = stage(0.12, 0.35);
  float matsuba = stage(0.35, 0.72);
  float yanagi = stage(0.72, 0.9);
  float chiri = stage(0.9, 1.0) * (1.0 - done);
  float rate = 0.14 * botan + 0.6 * matsuba + 0.32 * yanagi + 0.1 * chiri;
  float reach = 0.11 * botan + 0.15 * matsuba + 0.24 * yanagi + 0.08 * chiri;
  float depth = botan + 3.0 * matsuba + 3.0 * yanagi + chiri;
  float droop = 0.12 * botan + 0.15 * matsuba + 0.9 * yanagi + 0.5 * chiri;
  // Willow sparks barely fork: each burst only bends the path, so it reads as one long drooping arc.
  float spread = mix(1.0, 0.12, yanagi);
  float shrink = mix(0.62, 0.9, yanagi);
  vec2 v = p - bead;
  float sec = floor((atan(v.y, v.x) + 3.14159) / (TAU / SECTORS));
  float slotNow = floor(time / SLOT);
  vec3 light = vec3(0.0);
  for (int ds = -1; ds <= 1; ds++) {
    for (int k = 0; k < 3; k++) {
      float s = mod(sec + float(ds), SECTORS);
      float slot = slotNow - float(k);
      vec2 key = vec2(s, slot) + seed;
      if (hash2(key) > rate) continue;
      float tau = time - (slot + hash2(key + 3.1)) * SLOT;
      if (tau < 0.0) continue;
      float th = (s + 0.15 + 0.7 * hash2(key + 5.3)) * TAU / SECTORS - 3.14159;
      vec2 dir = vec2(cos(th), sin(th));
      vec2 start = bead;
      float len = reach * (0.55 + 0.6 * hash2(key + 7.7));
      float dur = 0.06 + 0.03 * hash2(key + 9.1);
      float tg = 0.0;
      // Walk down the fork tree, at each burst taking the daughter on this pixel's side.
      for (int g = 0; g < 4; g++) {
        if (float(g) > depth + 0.5 || tau < tg) break;
        float run = min((tau - tg) / dur, 1.0);
        vec2 head = start + dir * len * run;
        float h = segH(p, start, head);
        float d = length(p - start - (head - start) * h);
        // When the head passed this point, and how long ago.
        float since = tau - (tg + h * run * dur);
        float heat = exp(-since / PERSIST) * (1.0 - 0.15 * float(g));
        // Each generation is a smaller droplet: a finer line, a tighter glow, and a white-hot head.
        float fine = 1.0 - 0.22 * float(g);
        float line = smoothstep(px * (0.4 + 0.7 * fine), px * 0.1, d) + exp(-d / (px * (1.2 + 1.8 * fine))) * 0.3;
        light += mix(vec3(1.0, 0.45, 0.1), vec3(1.0, 0.95, 0.8), exp(-since / (PERSIST * 0.35))) * heat * line;
        light += vec3(1.0, 0.95, 0.85) * smoothstep(px * 2.0, 0.0, length(p - head)) * (1.0 - run) * 0.8;
        if (run < 1.0) break;
        // The droplet bursts: two finer, shorter sparks fly on, bent a little further down by gravity.
        float side = dot(p - head, vec2(-dir.y, dir.x)) >= 0.0 ? 1.0 : -1.0;
        dir = turn(dir, side * (0.3 + 0.5 * hash2(key + float(g) * 13.7 + side * 3.3)) * spread);
        dir = normalize(dir + vec2(0.0, droop * 0.6));
        start = head;
        len *= shrink;
        tg += dur;
        dur *= 0.75;
      }
    }
  }
  return light;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size.y;
  float aspect = size.x / size.y;
  float px = css;
  float done = step(0.0, fall);
  float dropped = done * 1.6 * fall * fall;
  vec2 bead = vec2(0.5 * aspect, 0.36 + dropped);
  vec3 light = sparks(p, bead, px, done);

  // The bead: molten slag that swells, quivers, glows and dims as it spends itself, then drops.
  vec2 v = p - bead;
  float spend = smoothstep(0.88, 1.0, progress);
  float rb = mix(0.006, 0.03, smoothstep(0.0, 0.12, progress)) * (1.0 - 0.25 * spend);
  float rr = length(v) / (rb * (1.0 + 0.07 * sin(atan(v.y, v.x) * 3.0 + time * 13.0) * noise2(vec2(time * 3.0, seed))));
  float fade = 1.0 - smoothstep(0.0, 0.5, fall) * done;
  float flicker = 0.9 + 0.1 * noise2(vec2(time * 25.0, seed));
  vec3 molten = mix(mix(vec3(1.0, 0.84, 0.5), vec3(0.85, 0.24, 0.04), smoothstep(0.2, 1.0, rr)), vec3(0.55, 0.08, 0.02), spend * 0.8);
  float ball = smoothstep(1.08, 0.92, rr);
  light = light * (1.0 - ball) + molten * ball * flicker * fade;
  light += vec3(1.0, 0.4, 0.08) * exp(-max(length(v) - rb, 0.0) / 0.035) * 0.45 * (1.0 - 0.6 * spend) * flicker * fade;

  // The twisted paper it hangs from, burnt to ash where it met the bead.
  float top = bead.y - rb * 0.6 - dropped;
  float sx = 0.5 * aspect + 0.003 * sin(p.y * 30.0 + time * 1.5);
  float paper = smoothstep(0.0045 + px, 0.0045 - px, abs(p.x - sx)) * step(p.y, top);
  float twist = 0.75 + 0.25 * smoothstep(0.3, 0.7, fract(p.y * 120.0 + (p.x - sx) * 300.0));
  vec3 paperC = mix(vec3(0.6, 0.27, 0.34) * twist, vec3(0.12, 0.1, 0.1), smoothstep(top - 0.05, top - 0.01, p.y));
  vec4 col = vec4(min(light, vec3(1.0)), clamp01(max(max(light.r, light.g), light.b)));
  gl_FragColor = vec4(paperC * paper, paper) + col * (1.0 - paper);
}`;
