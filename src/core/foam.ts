import type { Inks } from "./breakers.js";
import type { Point } from "./waveTouch.js";

const tau = 2 * Math.PI;
type Brush = CanvasRenderingContext2D;

// The lip outruns the shoulder, then drops while the body recedes.
export function lipMotion(phase: number): { lift: number; reach: number; fold: number; wash: number } {
  return {
    lift: 0.5 + 0.5 * Math.cos(phase),
    reach: 0.5 + 0.5 * Math.cos(phase - 0.78),
    fold: (0.5 + 0.5 * Math.cos(phase - 1.38)) ** 2,
    wash: (0.5 + 0.5 * Math.cos(phase - 2.36)) ** 4,
  };
}

// Branches open and roll at slightly different times along the crest.
function finger(ctx: Brush, p: Point, scale: number, bend: number, lean: number): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(lean);
  ctx.scale(scale, Math.abs(scale));
  ctx.beginPath();
  ctx.moveTo(-11, 5);
  ctx.bezierCurveTo(-9, -12, 6, -18, 15, -9);
  ctx.bezierCurveTo(21, -11, 29, -4, 26, 3);
  ctx.bezierCurveTo(36 + bend, 5, 36, 24 + bend, 23 - bend, 25 + bend);
  ctx.bezierCurveTo(32 - bend, 12 + bend, 21, 7, 17, 13);
  ctx.quadraticCurveTo(20, 17, 14, 21);
  ctx.quadraticCurveTo(14, 11, 5, 12);
  ctx.lineWidth = 1.1 / Math.abs(scale);
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

function jet(ctx: Brush, start: Point, phase: number, i: number, scale: number): void {
  const launch = i < 8 ? 0.02 + i * 0.12 : 1.4 + (i - 8) * 0.06;
  const t = ((phase - launch + 2 * tau) % tau) / (1.4 + 0.48 * Math.cos(i * 7));
  if (t >= 1) return;
  const x = start.x + scale * t * (37 + 61 * Math.sin(i * 4));
  const y = start.y + Math.abs(scale) * t * (52 - (180 + 97 * Math.cos(i * 3)) * (1 - t));
  const r = Math.abs(scale) * (1.8 + i % 4) * Math.sin(Math.PI * t);
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.3, t * 2, 0, tau);
  ctx.fill();
}

export function foam(ctx: Brush, phase: number, row: number, inks: Inks, at: (u: number) => Point, width: number): void {
  const size = width / 115;
  const direction = row === 2 ? 1 : -1;
  const { reach, fold, wash } = lipMotion(phase);
  const end = 0.25 + 0.13 * reach + 0.19 * fold;
  const start = -0.94 + 0.18 * Math.sin(phase);
  ctx.fillStyle = inks.paper;
  ctx.strokeStyle = inks.deep;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 96; i++) {
    const t = i / 96;
    const u = start + (end - start) * t;
    const p = at(u);
    const r = size * (4 + 10 * t + 3 * Math.sin(phase * 2 + i * 0.64)) * Math.sin(Math.PI * t) ** 0.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, tau);
    ctx.fill();
  }
  for (let i = 0; i < 12; i++) {
    const t = (i + 1) / 12;
    const lag = phase - i * 0.27;
    const u = start + (end - start) * t;
    const scale = size * (0.24 + t * 0.69) * (1 + 0.26 * Math.sin(lag * 2 + i * 4));
    finger(ctx, at(u), direction * scale, 9 * lipMotion(lag).fold, direction * (0.48 * Math.sin(lag + i * 2) + t - 0.8));
  }
  for (let i = 0; i < 23; i++) jet(ctx, at(i < 8 ? i / 12 - 0.5 : end), phase, i, size * direction);
  ctx.save();
  ctx.globalAlpha = wash;
  for (let i = 0; i < 18; i++) {
    const p = at(end + i * 0.034);
    ctx.beginPath();
    ctx.arc(p.x, p.y, size * (6 + 5 * Math.sin(i * 2 + phase)), 0, tau);
    ctx.fill();
  }
  ctx.restore();
}
