/** Pointer samples in CSS pixels and seconds. A new run starts on re-entry. */
export type TrailPoint = readonly [x: number, y: number, time: number, run?: number];
const LIMIT = 64;

/** Store anchors sparsely. The renderer also receives the live tip between anchors. */
export function addPoint(trail: readonly TrailPoint[], point: TrailPoint, life: number): TrailPoint[] {
  const last = trail.at(-1);
  const [x, y, t, run] = point;
  const kept = trail.filter((one) => t - one[2] <= life);
  if (last && kept.length && run === last[3] && Math.hypot(x - last[0], y - last[1]) < 10 && t - last[2] < 0.35) return kept;
  return [...kept, point].slice(-LIMIT);
}

/** Keep the unsampled tip separate so sub-10px motion follows the pointer.
 * A pause deposits ink at the tip. Leaving the surface also lifts the brush. */
export class Trail {
  private anchors: TrailPoint[] = [];
  private tip: TrailPoint | undefined;
  private run = 0;

  constructor(private readonly life: number) {}

  move(x: number, y: number, time: number): void {
    if (this.tip && time - this.tip[2] > 0.12) this.commit(time);
    this.tip = [x, y, time, this.run];
    this.anchors = addPoint(this.anchors, this.tip, this.life);
  }

  leave(time: number): void {
    this.commit(time);
    this.run++;
  }

  private commit(time: number): void {
    this.anchors = this.frame(time).slice(-LIMIT);
    this.tip = undefined;
  }

  frame(time: number): TrailPoint[] {
    this.anchors = this.anchors.filter((point) => time - point[2] < this.life);
    const points = [...this.anchors];
    if (this.tip) {
      const [x, y, laid] = this.tip;
      const until = Math.min(laid + 1.5, time);
      if (time - until >= this.life) this.tip = undefined;
      else {
        if (points.at(-1) !== this.tip) points.push(this.tip);
        if (until - laid > 0.045) points.push([x, y, until, this.run]);
      }
    }
    return points;
  }
}

interface Knot {
  x: number;
  y: number;
  time: number;
  wet: number;
  rest: number;
  run: number;
}

function mix(a: Knot, b: Knot, t: number): Knot {
  return {
    x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
    time: a.time + (b.time - a.time) * t, wet: a.wet + (b.wet - a.wet) * t,
    rest: 0, run: a.run,
  };
}

// Interpolate load along the path so a change of speed leaves a gradual taper.
function knots(points: readonly TrailPoint[]): Knot[] {
  const path: Knot[] = [];
  for (const [x, y, time, run = 0] of points) {
    const last = path.at(-1);
    if (last?.run !== run) {
      path.push({ x, y, time, run, wet: 0.55, rest: 0 });
      continue;
    }
    const distance = Math.hypot(x - last.x, y - last.y);
    if (distance < 1) {
      last.rest = time - last.time;
      continue;
    }
    const speed = distance / Math.max(time - last.time - last.rest, 1 / 240);
    const load = 1 / (1 + (speed / 395) ** 2);
    const wet = last.wet + (load - last.wet) * (1 - Math.exp(-distance / 16));
    path.push({ x, y, time, run, wet, rest: 0 });
  }
  return path;
}

// Two rounds of corner cutting round off the hand's turns without overshoot.
// Pin the beginning, the live tip and the centre of each resting pool.
function smooth(path: readonly Knot[]): Knot[] {
  const result: Knot[] = [];
  path.forEach((point, i) => {
    const a = path[i - 1], b = path[i + 1];
    if (a?.run !== point.run || b?.run !== point.run || point.rest > 0) result.push(point);
    else result.push(mix(point, a, 0.25), mix(point, b, 0.25));
  });
  return result;
}

// Six vertices per quad. Each holds both endpoints (x, y, deposition time,
// wetness), a corner and the duration of a pool, zero on moving segments.
export const TRAIL_STRIDE = 11;
export const TRAIL_CAPACITY = (LIMIT + 2) * 5 * 6 * TRAIL_STRIDE;
const CORNERS = [[0, -1], [1, -1], [0, 1], [0, 1], [1, -1], [1, 1]] as const;

export function trailVertices(points: readonly TrailPoint[], data: Float32Array): number {
  const path = smooth(smooth(knots(points)));
  let offset = 0;
  const quad = (a: Knot, b: Knot, rest: number): void => {
    const ends = [a.x, a.y, a.time + (rest ? 0 : a.rest), a.wet, b.x, b.y, b.time, b.wet];
    for (const [x, y] of CORNERS) {
      data.set(ends, offset);
      data[offset + 8] = x;
      data[offset + 9] = y;
      data[offset + 10] = rest;
      offset += TRAIL_STRIDE;
    }
  };
  path.forEach((point, i) => {
    const last = path[i - 1];
    if (last?.run === point.run) quad(last, point, 0);
    if (point.rest > 0) quad(point, point, point.rest);
  });
  return offset / TRAIL_STRIDE;
}
