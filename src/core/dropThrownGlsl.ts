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
  // A blot burst into thorns, a few thick spikes and many hair-thin ones, beads past their tips, satellites
  // and a little mist in clumps, all of it heaviest on the sides the ink was thrown to.
  splash: `
  if (far > R * 6.2) return 0.0;
  vec2 w = v + R * 0.28 * warp2(v / R * 1.2 + s);
  vec2 n = w / max(length(w), 1e-6);
  float lean = thrown(n, s);
  float body = blot(w, R * 0.9 * grow, s, 0.3, 0.12) - R * ((0.25 + 0.6 * lean) * thorns(n, s, 7.0) + 0.22 * thorns(n, s + 5.0, 14.0)) * expoOut(age / 0.14);
  body = rays(v, body, R, s, 13.0, 2.4, 0.11, age, px);
  body = rays(v, body, R, s + 9.0, 64.0, 4.0, 0.03, age, px) + rough;
  float d = min(body, satellites(v, R, s, 30.0, 0.6, 1.6, 4.8, 0.24, age, 0.0, TAU, px) + rough * 0.3);
  float ring = smoothstep(R * 1.5, R * 2.2, far) * smoothstep(R * 5.5, R * 3.0, far);
  d = min(d, specks(p, 1.0 / 120.0, 0.3 * ring * (0.3 + lean) * smoothstep(0.4, 0.7, fbm(p * 7.0 + s)), age, s, px));
  return shade(p, d, body, R, s, 0.15, R * 0.1, age, fib, aa);`,
  // A short smear where the brush let go, then streaks fanning along the throw, a few thick and most
  // hair-thin, all curving one way, each ending in a teardrop whose tail points back along the streak.
  flick: `
  if (far > R * 10.0) return 0.0;
  vec2 w = v + R * 0.22 * warp2(v / R * 1.4 + s);
  vec2 dab = vec2(dot(w, u) / 2.6, dot(w, side));
  vec2 n = dab / max(length(dab), 1e-6);
  // The bristles leave the paper at the far end of the dab, so that end frays.
  float body = blot(dab, R * 0.5 * grow, s, 0.3, 0.12) - R * 0.3 * thorns(n, s, 6.0) * smoothstep(-0.3, 0.7, n.x) * grow + rough;
  float turnSide = hash2(vec2(s, 9.0)) > 0.5 ? 1.0 : -1.0;
  float lines = 1e4;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float hl = hash2(vec2(s + 11.0, fi + 70.0));
    float hw = hash2(vec2(fi + 3.0, s + 13.0));
    vec2 ui = turn(u, (hash2(vec2(fi + 70.0, s)) - 0.5) * 0.9);
    vec2 si = vec2(-ui.y, ui.x);
    float len = R * (2.5 + 5.5 * hl);
    float bend = turnSide * (0.08 + 0.25 * hash2(vec2(s + 17.0, fi * 2.3)));
    float reach = len * expoOut((age - 0.01) / (0.1 + 0.1 * hl));
    float rw = R * (0.012 + 0.07 * hw * hw);
    vec2 prev = ui * R * 0.3;
    for (int k = 1; k <= 4; k++) {
      float f = float(k) / 4.0;
      vec2 next = ui * (R * 0.3 + reach * f) + si * bend * reach * f * f;
      lines = min(lines, segment(v, prev, next, max(rw * (0.2 + 0.8 * (f - 0.25)), px * 0.5), rw * (0.2 + 0.8 * f)));
      prev = next;
    }
    float rh = R * (0.09 + 0.2 * hw * hw) * smoothstep(0.75, 1.0, reach / len);
    vec2 tang = normalize(ui + si * 2.0 * bend);
    lines = smin(lines, segment(v, prev - tang * rh * 2.6, prev, rh * 0.3, rh), R * 0.04);
  }
  float d = min(min(body, lines + rough * 0.4), satellites(v, R, s, 10.0, 0.6, 2.0, 9.0, 0.25, age, dirA, 0.9, px) + rough * 0.3);
  return shade(p, d, body, R, s, 0.25, R * 0.2, age, fib, aa);`,
  // A dry brush rubbed off: its ink catches only on the raised fibres, a grain thick in the middle that
  // gives out in patches, with specks thrown round it and no halo.
  spray: `
  float cloud = R * 3.0;
  if (far > cloud * 1.8) return 0.0;
  vec2 e = vec2(dot(v, u) / 1.5, dot(v, side)) + cloud * 0.35 * warp2(v / cloud * 2.0 + s);
  float fall = exp(-2.2 * dot(e, e) / (cloud * cloud));
  float clump = smoothstep(0.4, 0.72, fbm(p * 9.0 + s));
  float tooth = 0.55 * noise2(p * 240.0 + s) + 0.45 * fib;
  float cover = pow(fall, 1.2) * (0.45 + 0.55 * clump) * smoothstep(0.0, 0.25, age);
  float rubbed = 0.9 * smoothstep(-0.04, 0.04, tooth - 1.0 + 0.75 * cover);
  float d = specks(p, 1.0 / 150.0, min(fall * (0.06 + 0.6 * clump), 0.9), age, s, px);
  d = min(d, specks(p + 0.37, 1.0 / 60.0, fall * (0.08 + 0.4 * clump), age, s + 4.0, px));
  d = min(d, satellites(v, R, s, 14.0, 0.5, 0.8, 3.4, 0.3, age, 0.0, TAU, px));
  return max(shade(p, d, 1e4, R, s, 0.3, 0.0, age, fib, aa), rubbed);`,
} as const;
