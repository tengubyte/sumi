/** What a drop puts on the water: nothing (clear water that pushes ink aside), ink, pale ink, or the accent. */
export type MarbleInk = "clear" | "ink" | "pale" | "accent";

interface Timed {
  /** Seconds from the start of the run when it begins. */
  readonly at: number;
  /** Seconds it takes. */
  readonly span: number;
}

/**
 * One step of a suminagashi, in tray heights (the tray is 1 high), y down, angles in radians. A drop lands
 * and pushes out what is already there; a ring system is `n` drops landing in turn on one spot, ink and
 * clear water alternately, with drop `accent` (counted from the first) in the accent colour. A tine is
 * pulled through the water, a wave shears it sideways, and a vortex turns it.
 */
export type MarbleOp = Timed &
  (
    | { readonly kind: "drop"; readonly x: number; readonly y: number; readonly r: number; readonly ink: MarbleInk }
    | { readonly kind: "rings"; readonly x: number; readonly y: number; readonly r: number; readonly n: number; readonly accent?: number | undefined }
    | { readonly kind: "tine"; readonly x: number; readonly y: number; readonly angle: number; readonly shift: number; readonly sharp: number }
    | { readonly kind: "wave"; readonly angle: number; readonly amp: number; readonly length: number; readonly phase?: number | undefined }
    | { readonly kind: "vortex"; readonly x: number; readonly y: number; readonly turn: number; readonly sharp: number }
  );

const INK_INDEX: Readonly<Record<MarbleInk, number>> = { clear: 0, ink: 1, pale: 2, accent: 3 };

const easeOut = (t: number): number => 1 - (1 - t) ** 3;
const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function rows(op: MarbleOp, t: number): [number[], number[]] {
  switch (op.kind) {
    case "drop":
      return [[0, op.x, op.y, op.r * easeOut(t)], [INK_INDEX[op.ink], 0, 0, 0]];
    case "tine":
      return [[1, op.x, op.y, op.angle], [op.shift * easeInOut(t), op.sharp, 0, 0]];
    case "wave":
      return [[2, op.angle, op.amp * easeInOut(t), op.length], [op.phase ?? 0, 0, 0, 0]];
    case "vortex":
      return [[3, op.x, op.y, op.turn * easeInOut(t)], [op.sharp, 0, 0, 0]];
    case "rings":
      return [[4, op.x, op.y, op.r], [op.n * t, op.accent ?? -9, 0, 0]];
  }
}

/** The shader's uniforms `seconds` into the run: the first `max` operations that have begun, newest first. */
export function marbleRows(ops: readonly MarbleOp[], seconds: number, max: number): { count: number; a: Float32Array; b: Float32Array } {
  const live = ops.filter((op) => seconds >= op.at).slice(0, max).reverse();
  const a = new Float32Array(max * 4);
  const b = new Float32Array(max * 4);
  live.forEach((op, i) => {
    const [rowA, rowB] = rows(op, op.span > 0 ? Math.min((seconds - op.at) / op.span, 1) : 1);
    a.set(rowA, i * 4);
    b.set(rowB, i * 4);
  });
  return { count: live.length, a, b };
}

/** Seconds until the last operation settles. */
export const marbleSeconds = (ops: readonly MarbleOp[]): number => ops.reduce((end, op) => Math.max(end, op.at + op.span), 0);

export const MARBLE_PATTERNS = ["rings", "flow", "comb"] as const;
export type MarblePattern = (typeof MARBLE_PATTERNS)[number];

/** A preset laid out for a tray `aspect` times as wide as it is high. */
export function marblePattern(pattern: MarblePattern, aspect: number): MarbleOp[] {
  // Each drop adds pi*r². Keep the final pool area proportional to the tray.
  const scale = Math.sqrt(aspect);
  const pool = (u: number, y: number, radius: number, n: number, at: number, accent?: number): MarbleOp => ({
    kind: "rings", x: aspect * u, y, r: radius / Math.sqrt(n), n, accent, at, span: 2.8,
  });
  if (pattern === "rings") {
    return [
      // Leave room for the current to bend the outermost ring on narrow trays.
      pool(0.53, 0.45, 0.416 * Math.min(1, aspect), 32, 0, 12),
      { kind: "wave", angle: 0.4, amp: 0.055, length: 0.61, phase: 0.5, at: 0, span: 3.7 },
      { kind: "wave", angle: 2.1, amp: 0.018, length: 0.29, phase: 1.7, at: 0.4, span: 4 },
      { kind: "vortex", x: aspect * 0.25, y: 0.32, turn: 1.1, sharp: 0.14, at: 1, span: 4 },
    ];
  }
  if (pattern === "comb") {
    const tines = [0.09, 0.23, 0.39, 0.56, 0.69, 0.84, 0.96].map(
      (f, k): MarbleOp => ({
        kind: "tine", x: aspect * f, y: 0.5, angle: 1.39,
        shift: k % 2 ? -0.38 : 0.46, sharp: 0.044 * aspect, at: 0.35 + k * 0.13, span: 3.1,
      }),
    );
    return [
      pool(0.21, 0.41, 0.39 * scale, 24, 0),
      pool(0.77, 0.56, 0.35 * scale, 20, 0.18, 8),
      pool(0.47, 0.62, 0.24 * scale, 16, 0.34),
      { kind: "wave", angle: 1.6, amp: 0.11, length: 0.86, at: 0, span: 2.5 },
      ...tines,
      { kind: "wave", angle: 0.23, amp: 0.095, length: 0.88, at: 1.2, span: 3.6 },
    ];
  }
  return [
    pool(0.29, 0.58, 0.51 * scale, 32, 0, 14),
    pool(0.82, 0.18, 0.32 * scale, 22, 0.22),
    pool(0.66, 0.78, 0.25 * scale, 16, 0.52),
    { kind: "wave", angle: 1.32, amp: 0.14, length: 1.3, phase: 0.3, at: 0, span: 3 },
    { kind: "vortex", x: aspect * 0.41, y: 0.4, turn: 5.8, sharp: 0.18, at: 0.1, span: 4.2 },
    { kind: "vortex", x: aspect * 0.74, y: 0.59, turn: -3.9, sharp: 0.14, at: 0.6, span: 4.3 },
    { kind: "wave", angle: -0.25, amp: 0.09, length: 0.78, phase: 1.1, at: 1, span: 4.6 },
  ];
}
