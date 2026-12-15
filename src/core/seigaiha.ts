import { touchWater, type Impulse } from "./waveTouch.js";
import { drawBreakers, inkFront, noise, type Inks } from "./breakers.js";
import { loopInView, playCanvas, prefersReducedMotion, type CanvasPainter } from "./play.js";
import type { Hex } from "./splatShader.js";
import { fitBuffer } from "./webgl.js";

export interface SeigaihaOptions {
  readonly interactive?: boolean | undefined;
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

function printFans(ctx: CanvasRenderingContext2D, inks: Inks, columns: number): void {
  const { width, height } = ctx.canvas;
  const { radius, rows, across } = waveLayout(width, height, columns);
  const ink = ctx.createLinearGradient(0, 0, 0, height);
  ink.addColorStop(0, inks.color);
  ink.addColorStop(1, inks.deep);
  ctx.fillStyle = ink;
  ctx.strokeStyle = inks.paper;
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= across; col++) {
      const x = (2 * col - row % 2) * radius;
      const y = row * radius * 0.56;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.fill();
      for (let band = 0; band < 4; band++) {
        ctx.beginPath();
        ctx.arc(x, y, radius * (0.965 - band * 0.142), Math.PI, 2 * Math.PI);
        ctx.lineWidth = radius * (0.065 - band * 0.009);
        ctx.stroke();
      }
    }
  }
  const frame = ctx.getImageData(0, 0, width, height);
  for (let i = 3; i < frame.data.length; i += 4) frame.data[i] = 255 - 27 * noise(i);
  ctx.putImageData(frame, 0, 0);
}

function paperGrain(plateCtx: CanvasRenderingContext2D): void {
  const plate = plateCtx.canvas;
  // A fixed grain keeps the moving ink registered to the paper.
  plate.width = plate.height = 192;
  const grain = plateCtx.createImageData(192, 192);
  for (let i = 0; i < grain.data.length; i += 4) {
    const value = noise(i) > 0.5 ? 255 : 0;
    grain.data.fill(value, i, i + 3);
    grain.data[i + 3] = noise(i + 1) * 19;
  }
  plateCtx.putImageData(grain, 0, 0);
}

function painter(canvas: HTMLCanvasElement, options: SeigaihaOptions): CanvasPainter | null {
  const ctx = canvas.getContext("2d");
  const plate = document.createElement("canvas");
  const plateCtx = plate.getContext("2d");
  if (!ctx || !plateCtx) return null;
  const inks = { paper: options.paper ?? "#fffdf8", color: options.color ?? "#639ada", deep: options.deep ?? "#173766" };
  const fans = options.pattern === "fans";
  const duration = Math.max(0, options.duration ?? (fans ? 3.6 : 8));
  if (!fans) paperGrain(plateCtx);
  const grain = fans ? null : ctx.createPattern(plate, "repeat");
  const hits: Impulse[] = [];
  const stop = options.interactive && !fans && duration > 0 && !prefersReducedMotion() ? touchWater(canvas, hits) : undefined;
  let mask: ReturnType<typeof inkFront> | undefined;
  return {
    duration,
    draw(seconds) {
      const resized = fitBuffer(canvas, 4_000_000);
      const { width, height } = canvas;
      const progress = duration > 0 ? seconds / duration : 1;
      if (!fans) {
        drawBreakers(ctx, inks, progress, hits);
        if (grain) {
          ctx.fillStyle = grain;
          ctx.fillRect(0, 0, width, height);
        }
        return;
      }
      if (resized || !mask) {
        plate.width = width;
        plate.height = height;
        printFans(plateCtx, inks, options.columns ?? 5);
        mask = inkFront(width, height);
      }
      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(plate, 0, 0);
      if (progress < 1) {
        ctx.globalCompositeOperation = "destination-in";
        ctx.drawImage(mask(progress), 0, 0, width, height);
      }
      ctx.fillStyle = inks.paper;
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    },
    dispose() {
      stop?.();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}

export function paintSeigaiha(canvas: HTMLCanvasElement, options: SeigaihaOptions = {}): () => void {
  const create = (): CanvasPainter | null => painter(canvas, options);
  if (options.pattern !== "fans" && (options.duration ?? 8) > 0 && !prefersReducedMotion()) {
    return loopInView(canvas, create, options.delay ?? 0);
  }
  return playCanvas(canvas, create, options.delay);
}
