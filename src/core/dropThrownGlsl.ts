// The body of inkAt for the kinds that keep the shape they were thrown in.
// In scope: p, the drop's centre c, radius R, way of travel dirA as u and side, seed s, age, fibres fib,
// one pixel px, aa, v = p - c, far = |v|, rough and the core's grow.
export const THROWN_INK = {
  // A blot bent out of round, with thorns on the side it was thrown to, perhaps a smaller drop or two merged
  // into its rim, a few satellites, and one or two thinner drops beside it that dry grey.
  drop: `
  if (far > R * 3.8) return 0.0;
  vec2 w = v + R * 0.34 * warp2(v / R * 1.1 + s);
  vec2 n = w / max(length(w), 1e-6);
  float body = blot(w, R * grow, s, 0.2, 0.08) - R * 0.3 * thorns(n, s, 5.0) * (0.3 + 0.7 * thrown(n, s)) * grow;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float h = hash2(vec2(fi + 50.0, s));
    if (h < 0.5) continue;
    float a = TAU * hash2(vec2(s, fi + 50.0));
    body = smin(body, length(w - vec2(cos(a), sin(a)) * R * (0.85 + 0.45 * h) * grow) - R * (0.18 + 0.3 * (h - 0.5)) * grow, R * 0.1);
  }
  body += rough;
  float d = min(body, satellites(v, R, s, 16.0, 0.45, 1.35, 3.0, 0.32, age, 0.0, TAU, px) + rough * 0.3);
  float ink = shade(p, d, body, R, s, 0.5, R * 0.5, age, fib, aa);
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float h = hash2(vec2(s + 31.0, fi));
    float land = 0.06 + 0.1 * fi;
    if (h < 0.35 || age < land) continue;
    float a = TAU * hash2(vec2(fi + 31.0, s));
    float r = R * (0.3 + 0.35 * h);
    vec2 q = v - vec2(cos(a), sin(a)) * (R * 1.1 + r * (0.2 + 1.2 * hash2(vec2(fi, s + 37.0))));
    if (length(q) > r * 2.0) continue;
    float dq = blot(q + r * 0.3 * warp2(q / r * 1.3 + s + fi), r * sqrt(clamp01((age - land) / 0.1)), s + fi * 3.0, 0.25, 0.1) + rough;
    float pale = thinDrop(p, dq, r, s + fi, 0.28 + 0.3 * h, age - land, fib, aa);
    ink += pale * (1.0 - ink);
  }
  return ink;`,
  // A sheet breaks into uneven lobes. Narrow necks feed the leading beads
  // along the main throw, with a shorter counter-splash across the heel.
  splash: `
  if (far > R * 5.5 || age <= 0.0) return 0.0;
  float heading = dirA + 1.3 * (hash2(vec2(s, 3.7)) - 0.5);
  vec2 axis = vec2(cos(heading), sin(heading));
  vec2 q = v / R;
  vec2 w = q + 0.42 * warp2(q * 1.15 + s);
  float body = blot(w - 0.16 * axis, grow, s, 0.52, 0.21);
  float front = expoOut(age / 0.34);
  for (int j = 0; j < 9; j++) {
    vec2 id = vec2(float(j), s);
    float a = (float(j) - 3.0) * 0.42 + 0.31 * (hash2(id) - 0.5);
    if (j >= 7) a += 1.12;
    vec2 dir = turn(axis, a);
    float k = hash2(id + 9.7);
    float reach = (1.14 + (j < 7 ? 2.35 : 0.9) * k * k) * front;
    float wide = mix(0.34, 0.13, k) * grow;
    vec2 tip = dir * reach;
    vec2 lane = mix(w, q, 0.68);
    float arm = segment(lane, dir * (0.48 * grow), tip, wide, 0.024 * grow);
    body = smin(body, arm, 0.21 * grow);
    float flight = 0.12 + 0.18 * k;
    float bead = length(lane - tip * (1.0 + 0.19 * smoothstep(0.07, flight, age)));
    body = min(body, bead - grow * (0.05 + 0.14 * hash2(id + 6.4)));
  }
  body = body * R + rough;
  float dots = satellites(v, R, s, 19.0, 0.78, 1.45, 4.9, 0.32, age, heading, 2.75, px);
  dots = min(dots, satellites(v, R, s + 7.2, 11.0, 0.48, 1.2, 2.6, 0.19, age, heading + 3.14, 2.6, px));
  float dust = specks(p, R * 0.19, 0.11 * smoothstep(0.4, 0.7, noise2(q + s)) *
    (1.0 - smoothstep(1.0, 4.3, length(q - axis))), age, s, px);
  float d = min(body, min(dust, dots + rough * 0.45));
  return shade(p, d, body, R, s, 0.5, R * 0.28, age, fib, aa);`,
  // A single pressure stroke in brush coordinates. Separate the hairs as
  // pressure drops, leaving paper visible between them along the dry tail.
  flick: `
  if (far > R * 10.0 || age <= 0.0) return 0.0;
  vec2 q = vec2(dot(v, u), dot(v, side)) / R;
  float span = 5.0 + 1.8 * hash2(vec2(s, 7.1));
  float t = clamp01((q.x + 0.75) / span);
  float bend = (hash2(vec2(s, 9.0)) > 0.5 ? 1.0 : -1.0) * (0.72 + 0.46 * hash2(vec2(s, 1.3)));
  float lift = hash2(vec2(3.8, s));
  float axis = bend * t * (t * (2.2 + 1.8 * lift) - 2.44);
  axis += 0.28 * sin(6.28 * t) * (hash2(vec2(s, 23.0)) - 0.5);
  float y = q.y - axis + 0.11 * (noise2(vec2(q.x * 1.3, s)) - 0.5);
  float press = 0.08 + (0.56 + lift * 0.42) * smoothstep(0.0, 0.14 + 0.25 * lift, t);
  float width = press * pow(1.0 - t, 0.82);
  float lane = y / max(0.26, width + 0.36 * t);
  float hair = noise2(vec2(t * 2.5 + s, lane * 14.0 + t * 1.7));
  float bundle = noise2(vec2(t * 4.0, lane * 4.1 + s));
  float tip = 1.0 - pow(1.0 - clamp01(age / 0.21), 2.0);
  float front = span * tip * (0.73 + 0.34 * hair + 0.14 * bundle) - 0.75;
  float edge = abs(y) - width - 0.41 * (bundle - 0.5) - 0.22 * (hair - 0.5);
  float stroke = max(edge, max(-0.75 - q.x, q.x - front));
  float heel = blot(vec2(q.x + 0.12, y), 0.59 * grow, s, 0.48, 0.21);
  float d = smin(heel, stroke, 0.14) * R + rough;
  float load = 0.52 * hair + 0.32 * bundle + 0.16 * fib;
  float dry = smoothstep(0.05, 0.76, t) * (0.44 + 0.16 * abs(lane));
  float paint = shade(p, d, d, R, s, 0.4, R * 0.11, age, fib, aa);
  paint *= smoothstep(dry - 0.07, dry + 0.12, load) * (0.77 + 0.23 * load);
  float spray = satellites(v, R, s, 24.0, 0.77, 1.3, 8.8, 0.25, age, dirA + bend * 0.04, 1.26, px);
  float dots = 1.0 - smoothstep(-aa, aa, spray + rough * 0.45);
  return max(paint, dots * (0.82 + 0.18 * fib));`,
  // A spray travels in a widening fan. Bands of mist between larger
  // droplets leave clean paper where the brush hairs parted.
  spray: `
  if (far > 5.3 * R || age <= 0.0) return 0.0;
  vec2 q = vec2(dot(v, u), dot(v, side)) / R;
  q.x += 1.55;
  float t = clamp01(q.x / 5.7);
  float bend = (hash2(vec2(s, 3.0)) - 0.5) * 1.6;
  float y = (q.y - bend * t * t) / (0.32 + t * 1.58);
  float fan = exp(-1.6 * y * y) * smoothstep(-0.45, 1.1, q.x) * (1.0 - smoothstep(2.1, 6.2, q.x));
  float hair = noise2(vec2(q.x * 0.64 + s, y * 7.0));
  float cloud = fan * (0.12 + hair) * smoothstep(0.21, 0.68, fbm(q * 1.7 + s));
  float hit = age - t * 0.17;
  float beads = specks(p, R * 0.29, cloud * 1.2, hit, s, px);
  float mist = specks(p, R * 0.097, 0.94 * cloud, hit, s + 5.2, px);
  float grit = specks(p, R * 0.045, 0.55 * cloud, hit, s + 2.3, px);
  float ink = 1.0 - smoothstep(-aa, aa, min(beads, mist));
  float fine = 1.0 - smoothstep(-aa, aa, grit);
  float stain = cloud * (0.26 + 0.54 * fib) * smoothstep(0.04, 0.5, hit);
  return clamp01(max(ink, max(stain, fine * 0.63)) * (0.76 + 0.24 * fib));`,
} as const;
