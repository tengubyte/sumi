import { random } from "./random.js";

const SIDE = 1024;

/** Paint a seamless canopy once per seed. Draw across tile boundaries so the
 * sun can move the shadow over any aspect ratio without revealing a seam. */
export function canopy(seed: number): HTMLCanvasElement {
  const tile = document.createElement("canvas");
  tile.width = tile.height = SIDE;
  const ctx = tile.getContext("2d");
  if (!ctx) return tile;
  const next = random(seed);
  const paint = (path: Path2D, alpha: number): void => {
    ctx.globalAlpha = alpha;
    for (const x of [-SIDE, 0, SIDE]) {
      for (const y of [-SIDE, 0, SIDE]) {
        ctx.setTransform(1, 0, 0, 1, x, y);
        ctx.fill(path);
      }
    }
  };
  const leaf = (x: number, y: number, angle: number): void => {
    const length = 44 + 85 * next();
    const width = length * (0.12 + next() * 0.17);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const path = new Path2D();
    path.moveTo(x, y);
    path.quadraticCurveTo(x + dx * length * 0.32 - dy * width, y + dy * length * 0.32 + dx * width, x + dx * length, y + dy * length);
    path.quadraticCurveTo(x + dx * length * 0.51 + dy * width, y + dy * length * 0.51 - dx * width, x, y);
    paint(path, 0.58 + 0.42 * next());
  };
  const branch = (x: number, y: number, angle: number, length: number, depth: number): void => {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const endX = x + dx * length, endY = y + dy * length;
    const half = 0.85 + depth * 1.25;
    const path = new Path2D();
    path.moveTo(x - dy * half, y + dx * half);
    path.lineTo(endX - dy * half * 0.68, endY + dx * half * 0.68);
    path.lineTo(endX + dy * half * 0.68, endY - dx * half * 0.68);
    path.lineTo(x + dy * half, y - dx * half);
    paint(path, 0.95);
    // Let the base recede into softer shade instead of ending in a square cut.
    if (depth === 3) {
      for (let i = 0; i < 14; i++) {
        const stem = new Path2D();
        const a = i * 17, b = a + 17;
        const w = half + i * 0.26;
        stem.moveTo(x - a * dx - dy * w, y - a * dy + dx * w);
        stem.lineTo(x - b * dx - dy * w, y - b * dy + dx * w);
        stem.lineTo(x - b * dx + dy * w, y - b * dy - dx * w);
        stem.lineTo(x - a * dx + dy * w, y - a * dy - dx * w);
        paint(stem, (14 - i) / 15);
      }
    }
    if (depth === 0) {
      for (let i = 0; i < 5; i++) {
        const at = 0.16 + i * 0.21;
        leaf(x + dx * length * at, y + dy * length * at, angle + (i === 4 ? 0 : (i % 2 ? 1 : -1) * (0.43 + next() * 0.99)));
      }
      return;
    }
    branch(endX, endY, angle + (next() - 0.5) * 0.82, length * 0.74, depth - 1);
    branch(endX, endY, angle + (next() > 0.5 ? 1 : -1) * (0.49 + next() * 0.76), length * 0.62, depth - 1);
  };
  for (let i = 0; i < 7; i++) branch(next() * SIDE, next() * SIDE, next() * Math.PI * 2, 182 + next() * 94, 3);
  return tile;
}
