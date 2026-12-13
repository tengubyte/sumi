// The body of inkAt for the kinds the water goes on shaping after they land.
// In scope: p, the drop's centre c, radius R, way of travel dirA as u and side, seed s, age, fibres fib,
// one pixel px, aa, v = p - c, far = |v|, rough and the core's grow.
export const WET_INK = {
  // A soft grey stain of warped lobes that keeps spreading while it is wet. Its front billows into the dry
  // paper in scallops, feathered where the paper was damp. Two earlier fronts dried inside it, each leaving
  // a line and a darker wash within, and the pigment settles into the fibres.
  bloom: `
  if (far > R * 2.8) return 0.0;
  float g = 0.35 + 0.65 * pow(clamp01(age / 2.2), 0.45);
  vec2 w = v + R * 0.45 * warp2(v / R * 1.2 + s);
  float d = 1e4;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    vec2 o = R * 1.1 * (vec2(hash2(vec2(fi, s)), hash2(vec2(s, fi + 1.0))) - 0.5);
    d = smin(d, length(w - o * g) - R * (0.32 + 0.3 * hash2(vec2(fi + 3.0, s))) * g, R * 0.25);
  }
  d += R * 0.14 * (fbm(v / R * 4.0 + s) - 0.5) + R * 0.07 * (abs(2.0 * noise2(v / R * 9.0 + s) - 1.0) - 0.5) + 0.012 * (fib - 0.5);
  float dry = smoothstep(0.6, 2.2, age);
  float f1 = d + R * g * (0.12 + 0.14 * noise2(v / R * 2.0 + s + 7.0));
  float f2 = d + R * g * (0.34 + 0.2 * noise2(v / R * 1.6 + s + 11.0));
  float broken = smoothstep(0.4, 0.65, noise2(p * 9.0 + s));
  float lines = (1.0 - smoothstep(0.0, R * 0.03, abs(f1))) * broken + (1.0 - smoothstep(0.0, R * 0.04, abs(f2))) * (1.0 - 0.6 * broken);
  float wash = 0.12 + 0.2 * fbm(p * 8.0 + s) + 0.1 * smoothstep(0.01, -0.01, f1) + 0.24 * smoothstep(0.02, -0.02, f2) * (0.4 + fbm(p * 4.0 + s + 3.0));
  wash *= 0.9 + 0.2 * fib;
  float edge = 0.22 * (1.0 - smoothstep(0.0, 0.02, -d)) * smoothstep(0.4, 0.6, noise2(p * 14.0 + s)) * (0.3 + 0.7 * dry);
  float damp = smoothstep(0.4, 0.7, noise2(p * 4.0 + s * 2.3));
  float a = min(wash + edge + 0.13 * dry * lines, 0.9) * smoothstep(0.012 + R * 0.14 * damp, -0.008, d);
  float wet = 0.08 * smoothstep(R * 0.12 * (0.3 + fib) * g, 0.0, d);
  return max(a, d > 0.0 ? wet : 0.0);`,
  // The drop runs down the sheet, slowing as it thins, a bulb leading; sometimes a second, shorter run. A
  // run leans to one side as it goes, pools in beads and is pale where it ran fastest.
  drip: `
  if (far > R * 11.0) return 0.0;
  float runs = 1e4;
  float thin = 0.4;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float h = hash2(vec2(s, fi + 4.0));
    if (i == 1 && h < 0.45) continue;
    float lane = s + fi * 5.0;
    vec2 start = side * R * 0.38 * fi * (h > 0.72 ? 1.0 : -1.0);
    float run = R * (4.5 + 3.5 * h) * (1.0 - 0.55 * fi) * expoOut((age - 0.15 - 0.2 * fi) / 1.6);
    vec2 q = v - start;
    float along = dot(q, u);
    float sc = clamp(along, 0.0, run);
    float share = sc / max(run, 1e-4);
    float wr = max(R * (0.045 + 0.13 * pow(noise2(vec2(sc / R * 0.8, lane + 2.0)), 2.0)) * (1.0 - 0.45 * smoothstep(0.0, 0.6, share)), px * 0.7);
    float dRun = length(vec2(along - sc, dot(q, side) - R * meander(sc / R, lane))) - wr;
    runs = min(runs, dRun);
    if (dRun < wr) thin = max(thin, smoothstep(0.12, 0.4, share) * (1.0 - smoothstep(0.8, 0.95, share)));
    float rb = R * (0.22 - 0.06 * fi) * smoothstep(0.0, R * 1.5, run);
    vec2 front = start + u * run + side * R * meander(run / R, lane);
    runs = smin(runs, segment(v, front - u * rb * 1.2, front + u * rb * 0.2, rb * 0.4, rb), R * 0.06);
  }
  vec2 w = v + R * 0.3 * warp2(v / R * 1.1 + s);
  float head = blot(w, R * 0.62 * grow, s, 0.2, 0.1) - R * 0.2 * thorns(w / max(length(w), 1e-6), s, 5.0) * grow;
  float body = smin(head, runs, R * 0.15) + rough;
  float d = min(body, satellites(v, R, s, 12.0, 0.45, 1.0, 2.2, 0.27, age, 0.0, TAU, px) + rough * 0.3);
  return shade(p, d, body, R, s, thin, R * 0.2, age, fib, aa);`,
  // Pigment migrates to a pinned contact line. Uneven loading leaves a
  // translucent centre and receding, incomplete tide marks.
  ring: `
  if (far > R * 2.0 || age <= 0.0) return 0.0;
  vec2 q = v / R;
  vec2 w = q + 0.31 * warp2(q * 1.1 + s);
  float dry = smoothstep(0.18, 2.55, age);
  float d = blot(w, grow, s, 0.18, 0.055) + 0.5 * rough / R;
  float grain = fbm(q * 3.4 + s);
  float pool = smoothstep(0.21, 0.79, noise2(q * 1.36 + s));
  float width = 0.034 + 0.145 * pool * pool + 0.035 * grain;
  float rim = exp(-abs(d + width * 0.25) / width);
  float tide = abs(d + 0.21 + 0.24 * (grain - 0.5));
  float line = exp(-tide * 68.0) * smoothstep(0.39, 0.63, grain);
  float tone = mix(0.66, 0.035 + grain * 0.15, dry) + dry * (1.42 * rim + 0.64 * line);
  float inside = 1.0 - smoothstep(-aa / R, aa / R, d);
  float wick = exp(-max(0.0, d) * 23.0) * fib * dry * 0.42;
  return mix(wick, clamp01(tone * (0.76 + 0.39 * fib)), inside);`,
} as const;
