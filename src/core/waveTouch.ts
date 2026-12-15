export interface Impulse {
  x: number;
  y: number;
  start: number;
  push: number;
}

export interface Point {
  x: number;
  y: number;
}

export function disturb(point: Point, impulses: readonly Impulse[], now: number): Point {
  let dx = 0;
  let dy = 0;
  for (const hit of impulses) {
    const age = now - hit.start;
    if (age < 0 || age >= 1.6) continue;
    const x = point.x - hit.x;
    const y = point.y - hit.y;
    const distance = Math.sqrt(x * x + y * y * 1.6);
    const front = (distance - age * 247) / 63;
    if (Math.abs(front) > 3) continue;
    const force = Math.exp(-front * front - 2.2 * age) * (1 - age / 1.6) * Math.min(1, age * 16);
    dx += (hit.push + x / (distance + 24)) * force;
    dy += Math.cos(front * 2.7) * force;
  }
  return { x: point.x + 46 * Math.tanh(dx), y: point.y - 54 * Math.tanh(dy) };
}

export function touchWater(canvas: HTMLCanvasElement, impulses: Impulse[]): () => void {
  const tap = (event: PointerEvent): void => {
    const bounds = canvas.getBoundingClientRect();
    const scale = Math.max(bounds.width / 800, bounds.height / 600);
    if (!scale) return;
    const x = 400 + (event.clientX - bounds.left - bounds.width / 2) / scale;
    const y = 300 + (event.clientY - bounds.top - bounds.height / 2) / scale;
    const start = performance.now() / 1000;
    const last = impulses.at(-1);
    const moving = last && event.type === "pointermove" && start - last.start < 0.25;
    if (moving && (start - last.start < 0.05 || Math.hypot(x - last.x, y - last.y) < 14)) return;
    impulses.push({ x, y, start, push: moving ? Math.tanh((x - last.x) / 28) : 0 });
    if (impulses.length > 10) impulses.shift();
  };
  canvas.addEventListener("pointerdown", tap);
  canvas.addEventListener("pointermove", tap);
  return () => {
    canvas.removeEventListener("pointerdown", tap);
    canvas.removeEventListener("pointermove", tap);
  };
}

// Short broken strokes make the contact visible even between two crests.
export function ripples(ctx: CanvasRenderingContext2D, hits: readonly Impulse[], now: number, paper: string): void {
  ctx.strokeStyle = paper;
  ctx.lineCap = "round";
  for (const hit of hits) {
    const t = (now - hit.start) / 0.82;
    if (t < 0 || t >= 1) continue;
    const r = 9 + 155 * t;
    ctx.globalAlpha = 0.8 * (1 - t) ** 2;
    ctx.lineWidth = 3.6 * (1 - t);
    for (let i = 0; i < 4; i++) {
      const angle = i * 1.57 + t * 0.65;
      ctx.beginPath();
      ctx.ellipse(hit.x + hit.push * 41 * t, hit.y, r, r * 0.41, -0.14, angle, angle + 1.05);
      ctx.stroke();
    }
  }
}
