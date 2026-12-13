import { THROWN_INK } from "./dropThrownGlsl.js";
import { WET_INK } from "./dropWetGlsl.js";
import type { DropKind } from "./inkDrop.js";
import { SPLATTER_GLSL, SPLATTER_MAIN } from "./splatterGlsl.js";

import { TARASHIKOMI } from "./tarashikomiGlsl.js";

const KIND_INK: Readonly<Record<DropKind, string>> = { ...THROWN_INK, ...WET_INK, tarashikomi: TARASHIKOMI };

/**
 * Sumi ink landing on washi, seen from above, for one kind. Each kind is its own program: one shader
 * holding all kinds unrolls every loop and stalls the Direct3D compiler for tens of seconds. Every frame
 * comes straight from the time, so there is no simulation.
 */
export function dropTopFragment(kind: DropKind): string {
  return `${SPLATTER_GLSL}${inkAtGlsl(kind)}${SPLATTER_MAIN}`;
}

/** inkAt for one kind: how much ink lies at p from a drop landed at c, `age` seconds ago. Needs SPLATTER_GLSL. */
export function inkAtGlsl(kind: DropKind): string {
  return `
float inkAt(vec2 p, vec2 c, float R, float dirA, float s, float age, float fib, float px) {
  vec2 u = vec2(cos(dirA), sin(dirA));
  vec2 side = vec2(-u.y, u.x);
  vec2 v = p - c;
  float far = length(v);
  float aa = 1.2 * px;
  float rough = ((noise2(p * 180.0) - 0.5) * 1.6 + (noise2(p * 45.0) - 0.5) * 2.4) / 500.0;
  // It lands in an eighth of a second, then creeps outward for a while as the paper drinks it.
  float grow = sqrt(clamp01(age / 0.12)) * (0.92 + 0.08 * pow(clamp01(age / 2.5), 0.45));
${KIND_INK[kind]}
}
`;
}
