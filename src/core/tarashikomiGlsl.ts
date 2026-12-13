// Wet-on-wet wash in drop-local coordinates. A second pigment front follows
// channels of uneven moisture but cannot spread beyond the first damp area.
export const TARASHIKOMI = `
  if (far > 1.85 * R || age <= 0.0) return 0.0;
  vec2 q = vec2(dot(v, u), dot(v, side)) / R;
  vec2 path = warp2(q * 1.3 + s);
  vec2 sheet = q + 0.72 * path;
  float wet = pow(clamp01(age / 1.45), 0.36);
  float edge = blot(sheet, wet, s, 0.42, 0.14) + (fib - 0.5) * 0.058;
  float mask = 1.0 - smoothstep(-0.024, 0.036 + aa / R, edge);
  if (mask <= 0.0) return 0.0;
  float settle = smoothstep(0.6, 2.94, age);
  vec2 flow = sheet + warp2(sheet * 2.7 - s) * (0.15 + 0.45 * settle);
  float water = fbm(flow * 3.7 + s);
  vec2 centre = vec2(0.47 * sin(s), 0.29 * cos(s));
  float spread = pow(clamp01((age - 0.44) / 2.35), 0.51);
  float front = length(flow - centre) - spread * (0.42 + water * 0.72);
  float vein = exp(-abs(front) * 27.0);
  float pooling = 1.0 - smoothstep(-0.25, 0.09, front);
  float base = 0.08 + 0.39 * water + 0.29 * settle * exp(-abs(edge) * 32.0);
  float dark = (0.33 + 0.56 * water) * pooling + 0.31 * vein;
  return mask * clamp01((base + dark * smoothstep(0.44, 0.74, age)) * (0.82 + 0.32 * fib));
`;
