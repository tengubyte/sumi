import { foam } from "./foam.js";

import type { Hex } from "./splatShader.js";

export interface Inks {
  color: Hex;
  deep: Hex;
  paper: Hex;
}

export function noise(i: number): number {
  const n = Math.sin(i * 73.13 + 1.7) * 43758.545;
  return n - Math.floor(n);
}

const tau = Math.PI * 2;

// Both edges of each ribbon use the same family of curves. Changing the
// spacing along a curve tapers the cut towards the trough.
export function current(x: number, phase: number, row: number): number {
  return Math.sin(x * 0.011 + phase) * (49 + 17 * Math.cos(row * 3.1))
    + 21 * Math.sin(x * 0.018 - phase + row * 1.27);
}

function tide(ctx: CanvasRenderingContext2D, inks: Inks, time: number, row: number): void {
  const phase = time * tau + row * 2.23;
  const flip = row === 1 || row === 4;
  const base = row * 128 + 16;
  const crest = [550, 204, 285, 689, 579, 433][row] ?? 0;
  const width = [95, 82, 161, 88, 125, 80][row] ?? 100;
  const centre = crest + 36 * Math.sin(phase);
  const height = width * (0.7 + 0.14 * Math.cos(phase));
  ctx.save();
  ctx.translate(flip ? 800 : 0, base);
  ctx.scale(flip ? -1 : 1, 1);
  const y = (x: number, d: number): number => {
    const swell = current(x, phase, row);
    const u = (x - centre + d * 48) / width;
    const peak = Math.exp(-1.36 * u * u);
    return swell * (0.77 - 0.65 * peak) - height * peak + d * (179 + 24 * Math.sin(x / 85 + phase));
  };
  const point = (x: number, d: number): void => {
    ctx.lineTo(x, y(x, d));
  };
  ctx.beginPath();
  for (let x = -4; x <= 804; x += 4) point(x, 0);
  ctx.lineTo(804, 900);
  ctx.lineTo(-4, 900);
  ctx.fillStyle = inks.deep;
  ctx.fill();
  ctx.strokeStyle = inks.paper;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  const cuts = [0.012, 0.05, 0.084, 0.143, 0.214, 0.32, 0.46, 0.56, 0.67, 0.79, 0.92, 1.07, 1.23, 1.43];
  cuts.forEach((d, i) => {
    ctx.beginPath();
    for (let x = -4; x <= 804; x += 4) point(x, d);
    const wide = i === 2 || i === 5 || i === 9;
    const thickness = wide ? 0.108 : 0.019 + 0.019 * noise(i + row);
    for (let x = 804; x >= -4; x -= 4) {
      point(x, d + thickness * (0.69 + 0.41 * Math.cos(x * 0.015 - 2 * phase + i)));
    }
    ctx.fillStyle = wide || i % 3 === 1 ? inks.color : inks.paper;
    ctx.fill();
  });
  ctx.restore();
  if (row > 0 && row < 5 && row !== 3) {
    ctx.translate(centre, y(centre, 0) + 10);
    ctx.scale(width / 105, width / 105);
    foam(ctx, phase, row, inks.paper, inks.deep);
  }
  ctx.restore();
}

export function drawBreakers(ctx: CanvasRenderingContext2D, inks: Inks, time: number): void {
  const { width, height } = ctx.canvas;
  ctx.save();
  ctx.fillStyle = inks.deep;
  ctx.fillRect(0, 0, width, height);
  const scale = Math.max(width / 800, height / 600);
  ctx.translate((width - 800 * scale) / 2, (height - 600 * scale) / 2);
  ctx.scale(scale, scale);
  for (let row = 0; row < 6; row++) tide(ctx, inks, time, row);
  ctx.restore();
}

function grain(x: number, y: number): number {
  const i = Math.floor(x) + 317 * Math.floor(y);
  const u = x - Math.floor(x);
  const v = y - Math.floor(y);
  return (noise(i) * (1 - u) + noise(i + 1) * u) * (1 - v)
    + (noise(i + 317) * (1 - u) + noise(i + 318) * u) * v;
}

export function inkFront(width: number, height: number): (progress: number) => HTMLCanvasElement {
  const mask = document.createElement("canvas");
  const scale = Math.min(1, 720 / Math.max(width, height));
  mask.width = Math.max(1, Math.round(width * scale));
  mask.height = Math.max(1, Math.round(height * scale));
  const ctx = mask.getContext("2d");
  if (!ctx) return () => mask;
  const frame = ctx.createImageData(mask.width, mask.height);
  const field = new Uint8Array(mask.width * mask.height);
  for (let i = 0; i < field.length; i++) {
    const x = (i % mask.width) / mask.width;
    const y = Math.floor(i / mask.width) / mask.height;
    const fringe = (grain(7 * x, 9 * y) - 0.5) * 0.14 + (grain(41 * x, 44 * y) - 0.5) * 0.046;
    field[i] = 234 * Math.max(0, Math.min(0.95, 0.55 * x + 0.4 * y + fringe)) + noise(i) * 7;
  }
  return (progress) => {
    for (let i = 0; i < field.length; i++) {
      frame.data[i * 4 + 3] = (255 * progress - (field[i] ?? 0)) * 11;
    }
    ctx.putImageData(frame, 0, 0);
    return mask;
  };
}
