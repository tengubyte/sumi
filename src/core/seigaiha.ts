import { drawBreakers } from "./breakers.js";
import { loopInView, playCanvas, prefersReducedMotion, type CanvasPainter } from "./play.js";
import type { Hex } from "./splatShader.js";
import { fitBuffer } from "./webgl.js";

export interface SeigaihaOptions {
  readonly pattern?: "breakers" | "fans" | undefined;
  readonly color?: Hex | undefined;
  readonly deep?: Hex | undefined;
  readonly paper?: Hex | undefined;
  readonly columns?: number | undefined;
  readonly duration?: number | undefined;
  readonly delay?: number | undefined;
}

// Stagger adjacent rows by one radius. The next row covers the bottom of each fan.
export function waveLayout(width: number, height: number, columns: number): { radius: number; rows: number; across: number } {
  const count = Number.isFinite(columns) ? Math.max(2, Math.min(16, Math.round(columns))) : 5;
  const radius = Math.max(width / (2 * count), height / 32, 1);
  return { radius, rows: Math.ceil(height / (radius * 0.56)) + 2, across: Math.ceil(width / (2 * radius)) + 1 };
}

export function paintSeigaiha(canvas: HTMLCanvasElement, options: SeigaihaOptions = {}): () => void {
  const fans = options.pattern === "fans";
  const duration = Math.max(0, options.duration ?? (fans ? 3.6 : 7));
  const create = (): CanvasPainter | null => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    return {
      duration,
      draw(seconds) {
        fitBuffer(canvas, 4_000_000);
        const { width, height } = canvas;
        const { radius, rows, across } = waveLayout(width, height, options.columns ?? 5);
        const paper = options.paper ?? "#fff5dc";
        const progress = duration > 0 ? seconds / duration : 1;
        if (!fans) {
          drawBreakers(ctx, { paper, color: options.color ?? "#328693", deep: options.deep ?? "#102d5b" }, progress);
          return;
        }
        ctx.fillStyle = paper;
        ctx.fillRect(0, 0, width, height);
        const ink = ctx.createLinearGradient(0, 0, 0, height);
        ink.addColorStop(0, options.color ?? "#328693");
        ink.addColorStop(1, options.deep ?? "#102d5b");
        ctx.fillStyle = ink;
        ctx.strokeStyle = paper;
        for (let row = 0; row <= rows; row++) {
          for (let col = 0; col <= across; col++) {
            const start = 0.4 * row / rows + 0.3 * col / across;
            const t = Math.min(1, (progress - start) / 0.3);
            if (t <= 0) continue;
            const x = (2 * col - row % 2) * radius;
            const y = row * radius * 0.56;
            const r = radius * (1 - (1 - t) ** 3);
            ctx.beginPath();
            ctx.arc(x, y, r, 0, 2 * Math.PI);
            ctx.fill();
            for (let band = 0; band < 4; band++) {
              ctx.beginPath();
              ctx.arc(x, y, r * (0.965 - band * 0.142), Math.PI, 2 * Math.PI);
              ctx.lineWidth = r * (0.065 - band * 0.009);
              ctx.stroke();
            }
          }
        }
      },
      dispose() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      },
    };
  };
  if (!fans && duration > 0 && !prefersReducedMotion()) return loopInView(canvas, create, options.delay ?? 0);
  return playCanvas(canvas, create, options.delay);
}
