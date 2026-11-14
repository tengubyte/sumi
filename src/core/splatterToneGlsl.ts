/** How ink dries on washi, for the top view of InkDrop: its tones, its creeping edge and its halo. Needs the noise and the fibres. */
export const SPLATTER_TONE_GLSL = `
// Ink at a pixel. dAll is the distance to any ink (negative inside) and dBody to the main body, R across,
// which alone wicks a grey halo into the fibres. Wet, the ink is one black. As it dries it parts into tones:
// paler patches where it lay thin, more of them the more thin it is (0 to 1), and a darker line at the rim.
// Where the paper was damp the edge creeps out along the fibres; elsewhere it stays crisp.
float shade(vec2 p, float dAll, float dBody, float R, float s, float thin, float halo, float age, float fib, float aa) {
  float dry = smoothstep(0.3, 2.2, age);
  float damp = smoothstep(0.45, 0.75, noise2(p * 5.0 + s * 1.3));
  float creep = R * 0.11 * damp * pow(clamp01(age / 2.0), 0.45);
  // Only the body holds the water to creep, and it goes fibre by fibre, so the edge frays into hairs and
  // does not blur. What crept is thinner than what landed.
  float d = min(dAll, dBody - creep * (1.6 * fib - 0.3));
  float grain = 0.95 + 0.05 * noise2(p * 140.0);
  float pale = smoothstep(0.42, 0.66, fbm(p / R * 1.6 + s)) * smoothstep(0.0, R * 0.1, -dAll);
  float rim = 1.0 - smoothstep(0.0, R * 0.05 + 0.002, -dAll);
  float tone = grain * (1.0 - dry * thin * (0.12 + 0.6 * pale) * (0.6 + 0.8 * fib)) + 0.15 * rim * dry;
  tone *= 1.0 - 0.45 * smoothstep(0.0, creep + 1e-5, dAll);
  float body = clamp01(tone) * smoothstep(aa + creep * 0.1, -aa, d);
  float wick = halo * pow(clamp01((age - 0.1) / 1.2), 0.45) * (0.25 + 1.5 * fib);
  float wet = 0.24 * exp(-max(dBody, 0.0) / max(halo * 0.4, 1e-5)) * smoothstep(wick, wick - 2.0 * aa, dBody) * (0.6 + 0.8 * fib);
  return max(body, dBody > 0.0 ? wet : 0.0);
}

// A thin drop, d from its edge and R across: a grey wash tone strong, mottled where the pigment settled
// into the fibres, with the dark line that parts of its edge dry to.
float thinDrop(vec2 p, float d, float R, float s, float tone, float age, float fib, float aa) {
  float dry = smoothstep(0.3, 2.0, age);
  float mottle = 0.7 + 0.6 * fbm(p / R * 2.2 + s);
  float rim = (1.0 - smoothstep(0.0, R * 0.09, -d)) * smoothstep(0.3, 0.6, noise2(p / R * 3.0 + s));
  return clamp01(tone * mottle * (0.88 + 0.24 * fib) + (0.12 + 0.34 * dry) * rim) * smoothstep(aa + R * 0.05, -aa, d);
}
`;
