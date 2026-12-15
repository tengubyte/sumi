import { foam, lipMotion } from "./foam.js";

import { disturb, ripples, type Impulse, type Point } from "./waveTouch.js";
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

// Travel by whole wavelengths per loop. Neighbouring copies meet off the crest.
export function swell(time: number, row: number): { centre: number; period: number; phase: number; width: number } {
  const period = [610, 810, 893, 706, 840, 740][row] ?? 800;
  const origin = [550, 204, 285, 689, 579, 433][row] ?? 0;
  const width = [95, 82, 161, 88, 125, 80][row] ?? 100;
  const phase = tau * (time * (row === 1 ? 3 : 2) + row * 0.317 - 0.63 + (row === 4 ? 0.16 : 0));
  const x = origin + time * period + 14 * Math.sin(phase);
  return { centre: x - period * Math.floor(x / period), period, phase, width };
}

interface Sheet {
  time: number;
  now: number;
  hits: readonly Impulse[];
}

// Use the same material coordinates for the waterline, the cuts and foam.
// The surface folds past the foot while the deeper water lags behind it.
function surface(sheet: Sheet, row: number): (x: number, d: number) => Point {
  const { centre, period, phase, width } = swell(sheet.time, row);
  const { lift, reach, fold } = lipMotion(phase);
  const tall = row === 2 || row === 4 || row === 1;
  const height = width * (tall ? 0.72 + 0.74 * lift : 0.31 + 0.12 * lift);
  const base = [0, 225, 354, 458, 576, 667][row] ?? 0;
  const lean = width * (tall ? 0.44 + 0.58 * reach : 0.22);
  return (x, d) => {
    const offset = (x - centre) / period;
    const u = Math.sin(Math.PI * offset) * period / (Math.PI * width);
    const front = Math.sin(tau * offset) * period / (tau * width);
    const peak = Math.exp(-1.62 * u * u);
    const tip = Math.exp(-5 * (front - 0.19) ** 2) * peak;
    const long = 36 * Math.sin(tau * offset * 2 + row * 0.67);
    const short = 14 * Math.sin(0.018 * x - tau * sheet.time * 3 + row * 1.27);
    const hollow = Math.exp(-7 * (front - 0.88) ** 2) * peak;
    const surge = lean * (peak * 0.18 + tip * 0.91 - hollow * 1.26);
    const px = x + surge * (1 - d) - d * 47;
    const py = base + (long + short) * (1 - peak) - height * peak
      + tip * fold * width * 0.46 + d * (196 + 23 * Math.sin(x / 85 - tau * sheet.time * 2));
    const point = { x: row === 1 || row === 4 ? 800 - px : px, y: py };
    return sheet.hits.length ? disturb(point, sheet.hits, sheet.now) : point;
  };
}

function tide(ctx: CanvasRenderingContext2D, inks: Inks, sheet: Sheet, row: number): void {
  const at = surface(sheet, row);
  const profiles: Point[][] = [];
  ctx.beginPath();
  for (let x = -240; x <= 1038; x += 6) {
    const point = at(x, 0);
    profiles.push(sheet.hits.length
      ? [point, at(x, 0.25), at(x, 0.5), at(x, 0.75), at(x, 1), at(x, 1.25), at(x, 1.5), at(x, 1.75)]
      : [point, at(x, 1)]);
    ctx.lineTo(point.x, point.y);
  }
  const reverse = row === 1 || row === 4;
  ctx.lineTo(reverse ? -240 : 1040, 1050);
  ctx.lineTo(reverse ? 1040 : -240, 1050);
  ctx.fillStyle = inks.deep;
  ctx.fill();
  ctx.strokeStyle = inks.paper;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ribbons(ctx, inks, profiles, sheet.time, row);
  ctx.restore();
  if (row === 1 || row === 2 || row === 4) {
    const { centre, period, phase, width } = swell(sheet.time, row);
    for (let x = centre - period; x < 800 + width * 2; x += period) {
      if (x < -2 * width) continue;
      foam(ctx, phase, row, inks, (u) => at(x + width * u, 0), width);
    }
  }
}

function ribbons(ctx: CanvasRenderingContext2D, inks: Inks, profiles: Point[][], time: number, row: number): void {
  const edge = (j: number, d: number): void => {
    const column = profiles[j];
    if (!column) return;
    const depth = column.length === 2 ? d : d * 4;
    const k = Math.min(Math.floor(depth), column.length - 2);
    const a = column[k], b = column[k + 1];
    if (a && b) ctx.lineTo(a.x + (depth - k) * (b.x - a.x), a.y + (depth - k) * (b.y - a.y));
  };
  const cuts = [0.02, 0.09, 0.15, 0.26, 0.33, 0.43, 0.55, 0.66, 0.77, 0.89, 1.04, 1.19, 1.35, 1.52];
  cuts.forEach((d, i) => {
    ctx.beginPath();
    for (let j = 0; j < profiles.length; j++) edge(j, d);
    const wide = i % 3 === 0 || i === 2;
    const thickness = wide ? 0.086 : 0.015 + 0.018 * noise(i + row);
    for (let j = profiles.length - 1; j >= 0; j--) {
      edge(j, d + thickness * (0.75 + 0.32 * Math.cos(j * 0.09 - 3 * tau * time + i)));
    }
    ctx.fillStyle = wide || i % 3 === 1 ? inks.color : inks.paper;
    ctx.fill();
  });
}

export function drawBreakers(ctx: CanvasRenderingContext2D, inks: Inks, time: number, hits: readonly Impulse[] = []): void {
  const { width, height } = ctx.canvas;
  ctx.save();
  ctx.fillStyle = inks.deep;
  ctx.fillRect(0, 0, width, height);
  const scale = Math.max(width / 800, height / 600);
  ctx.translate((width - 800 * scale) / 2, (height - 600 * scale) / 2);
  ctx.scale(scale, scale);
  const now = performance.now() / 1000;
  const sheet = { time, hits: hits.filter((hit) => now - hit.start < 1.6), now };
  for (let row = 0; row < 6; row++) tide(ctx, inks, sheet, row);
  ripples(ctx, sheet.hits, now, inks.paper);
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
