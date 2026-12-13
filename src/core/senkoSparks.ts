import { random } from "./random.js";

// Seven overlapping time slots, five roots per slot, at most three splits.
// Willow paths use four segments per root instead of splitting.
const SLOTS = 7;
const ROOTS = 5;
const SLOT = 0.09;
export const SPARK_CAPACITY = SLOTS * ROOTS * 15;
export const SPARK_STRIDE = 6;

interface Flight {
  x: number;
  y: number;
  angle: number;
  length: number;
  age: number;
  generation: number;
}

/** Emit consecutive trail segments as x0, y0, x1, y1, heat and width.
 * Coordinates are relative to the bead in canvas heights. A fixed slot
 * seed makes the tree independent of frame rate and supports scrubbing. */
export function sparkTrails(out: Float32Array, seconds: number, progress: number, seed: number): number {
  if (progress < 0.1 || progress >= 1) return 0;
  const pine = progress >= 0.32 && progress < 0.73;
  const willow = progress >= 0.73 && progress < 0.91;
  const rate = pine ? 0.92 : willow ? 0.61 : progress < 0.32 ? 0.36 : 0.16;
  let count = 0;
  const current = Math.floor(seconds / SLOT);
  for (let slot = current - SLOTS + 1; slot <= current; slot++) {
    const next = random(seed + slot * 11.361);
    const flights: Flight[] = [];
    for (let root = 0; root < ROOTS; root++) {
      const angle = (root + next() + slot * 0.39) * 2 * Math.PI / ROOTS;
      const age = seconds - (slot + next()) * SLOT;
      const length = (0.085 + next() * 0.096) * (willow ? 0.78 : 1);
      if (next() < rate) flights.push({ x: 0, y: 0, angle, age, length, generation: 0 });
    }
    for (const f of flights) {
      const { x, y, angle, age, length, generation } = f;
      const duration = (willow ? 0.112 : 0.078) * (1 - generation * 0.12);
      const dx = length * Math.cos(angle);
      const dy = length * Math.sin(angle) + (willow ? 0.015 + generation * 0.026 : 0.006);
      const head = Math.min(1, age / duration);
      const tail = Math.max(0, (age - (willow ? 0.24 : 0.206)) / duration);
      if (head > tail) {
        const heat = Math.exp(-Math.max(0, age - duration) * 12);
        out.set([x + tail * dx, y + tail * dy, x + head * dx, y + head * dy, heat, 1 - 0.21 * generation], count * SPARK_STRIDE);
        count++;
      }
      if (generation >= (pine || willow ? 3 : 1)) continue;
      // Build both children even before their launch to keep random numbers
      // stable as other branches enter and leave the visible time window.
      for (const side of willow ? [0] : [-1, 1]) {
        const turn = side * (0.24 + 0.68 * next());
        flights.push({
          x: x + dx, y: y + dy, angle: angle + turn + 0.12 * Math.cos(angle),
          age: age - duration, length: length * (willow ? 0.87 : 0.48 + next() * 0.32),
          generation: generation + 1,
        });
      }
    }
  }
  return count;
}
