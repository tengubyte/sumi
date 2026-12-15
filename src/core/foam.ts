import type { Hex } from "./splatShader.js";

export interface Inks {
  color: Hex;
  deep: Hex;
  paper: Hex;
}

type Brush = CanvasRenderingContext2D;

export function noise(i: number): number {
  const n = Math.sin(i * 73.13 + 1.7) * 43758.545;
  return n - Math.floor(n);
}

const tau = 2 * Math.PI;
interface Crest {
  h: number;
  reach: number;
  fall: number;
  phase: number;
  curl: number;
  seed: number;
  time: number;
}

function jets(ctx: Brush, deep: Hex, crest: Crest): void {
  const { reach, fall, curl, phase, seed } = crest;
  const count = Math.ceil(curl * 0.36);
  for (let i = 0; i < count; i++) {
    const f = i / count;
    const n = noise(i + 82 * seed);
    const u = 1 - f;
    const x = 3 * u * u * f * reach * 0.73 + 3 * u * f * f * (reach + 12) + f ** 3 * reach;
    const y = (1.62 * u * f * f + f ** 3) * fall;
    const r = (0.042 + 0.079 * n) * curl * (0.74 + 0.26 * Math.sin(phase + i));
    froth(ctx, x, y, r);
    if (i % 3 !== 0) continue;
    const length = r * (2.5 + 3 * noise(i + 34));
    const angle = f * 2 - 0.77 + n * 0.48 + Math.sin(phase + i) * 0.25;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + 0.37 * Math.sin(i * 22));
    ctx.scale(length, length);
    ctx.beginPath();
    ctx.moveTo(-0.28, 0.08);
    ctx.bezierCurveTo(0.1, -0.61, 0.94, -0.43, 1, 0.18);
    ctx.bezierCurveTo(0.74, -0.18, 0.51, -0.07, 0.37, 0.04);
    ctx.quadraticCurveTo(0.76, 0, 0.72, 0.47);
    ctx.quadraticCurveTo(0.51, 0.1, 0.04, 0.34);
    ctx.strokeStyle = deep;
    ctx.lineWidth = 1.6 / length;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }
}

function froth(ctx: Brush, x: number, y: number, r: number): void {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
}

export function drawFoam(ctx: Brush, { paper, deep }: Inks, crest: Crest): void {
  const { h, seed, time, reach, fall, curl } = crest;
  // Froth runs along the upper contour and divides into smaller jets.
  ctx.fillStyle = paper;
  ctx.strokeStyle = paper;
  ctx.lineCap = "round";
  jets(ctx, deep, crest);
  for (let i = 0; i < 80; i++) {
    const u = i / 80;
    const x = -u * 166;
    const y = u * u * h * 0.48;
    const r = (1 - u) * (5 + 13 * noise(seed + i));
    froth(ctx, x, y, r);
    if (i % 6 === 0) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - r * 2, y - r, x - r * 3, y + r * 3);
      ctx.quadraticCurveTo(x - r * 1.5, y, x, y + r);
      ctx.fill();
    }
  }
  for (let i = 0; i < 160; i++) {
    const n = noise(i + seed);
    const flight = (time * 2 + noise(i + 523)) % 1;
    const x = (n * 1.65 - 0.65) * reach;
    const y = x < 0 ? x * x / 460 : fall * n ** 7;
    const a = flight * (1 - flight);
    const size = (0.6 + 3 * noise(i + 721) ** 3) * a * 4;
    froth(ctx, x + flight * (n - 0.4) * curl, y - a * curl * (0.65 + noise(i + 63) * 2.3), size);
  }
  ctx.fillStyle = deep;
  for (let i = 0; i < 115; i++) {
    const f = noise(i + 71);
    const x = f * reach;
    const y = (0.07 + 0.28 * noise(i + 981)) * curl + f ** 3 * fall * 0.59;
    froth(ctx, x, y, 0.5 + noise(i) ** 3 * 2.6);
  }
}
