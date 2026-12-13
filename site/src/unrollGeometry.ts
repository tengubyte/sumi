// Polar crop of the 560px source. The middle of the painted stroke is
// the neutral axis: it keeps its length while the inner fibres stretch.
const START = -0.0698;
const SPAN = 6.2134;
const INNER = 140;
const OUTER = 292;
const MID = (INNER + OUTER) / 2;
const HALF = (OUTER - INNER) / 2;
export const SEGMENTS = 240;
export const STRIP_SIZE = (SEGMENTS + 1) * 2 * 4;

/** Write alternating edge vertices (position, source UV). A travelling
 * point of contact separates the straight band from the remaining curl. */
export function unrollStrip(data: Float32Array, bend: number): { cx: number; cy: number; w: number; h: number } {
  const roll = Math.max(0, Math.min(1, bend));
  const contact = 1 - roll;
  const tilt = Math.max(0, (roll - 0.58) / 0.42);
  const base = (START + Math.PI / 2) * tilt * tilt * (3 - 2 * tilt);
  const tangent = (s: number): number => base + SPAN * Math.max(0, s - contact);
  const step = MID * SPAN / SEGMENTS;
  let x = 0, y = 0;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (let i = 0; i <= SEGMENTS; i++) {
    const s = i / SEGMENTS;
    const angle = tangent(s);
    const source = START + s * SPAN;
    for (let edge = 0; edge < 2; edge++) {
      const offset = (1 - 2 * edge) * HALF;
      const vx = x + Math.sin(angle) * offset;
      const vy = y - Math.cos(angle) * offset;
      const radius = (MID + offset) / 560;
      const at = 8 * i + edge * 4;
      data[at] = vx;
      data[at + 1] = vy;
      data[at + 2] = 0.5 + radius * Math.cos(source);
      data[at + 3] = 0.5 + radius * Math.sin(source);
      left = Math.min(left, vx);
      right = Math.max(right, vx);
      top = Math.min(top, vy);
      bottom = Math.max(bottom, vy);
    }
    const heading = tangent((i + 0.5) / SEGMENTS);
    x += step * Math.cos(heading);
    y += step * Math.sin(heading);
  }
  return { cx: (left + right) / 2, cy: (top + bottom) / 2, w: right - left, h: bottom - top };
}
