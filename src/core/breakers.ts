import { woodcut } from "./waveCuts.js";
import { lipMotion, type Pigments, type Cut } from "./foam.js";

import { disturb, ripples, type Impulse, type Point } from "./waveTouch.js";
import { rgb, type Hex } from "./splatShader.js";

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

function pale(ink: Hex, paper: Hex, ratio: number): string {
  const base = rgb(paper);
  const channels = rgb(ink).map((v, i) => Math.round(255 * (v + ((base[i] ?? 1) - v) * ratio)));
  return `rgb(${channels.join(",")})`;
}

function printWave(ctx: CanvasRenderingContext2D, sheet: Sheet, row: number, centre: number, inks: Pigments): void {
  const { period, phase } = swell(sheet.time, row);
  const flip = row === 1 || row === 4;
  const base = [-117, 53, 207, 357, 506, 664][row] ?? 0;
  const { lift, reach, fold, wash } = lipMotion(phase);
  const scale = period / 760;
  const height = [0.91, 0.86, 1.21, 0.65, 1, 0.9][row] ?? 1;
  const point = (x: number, y: number): Point => {
    const crest = Math.exp(-((x / 203) ** 2) - (y / 134) ** 2);
    const lip = Math.exp(-(((x - 111) / 81) ** 2) - ((y - 30) / 81) ** 2);
    const flow = Math.sin(x * Math.PI / 190 + phase - y * 0.012);
    const px = centre + scale * (x + (reach - 0.5) * 87 * crest + 41 * lip * fold);
    const py = base + height * (y + 19 * flow - 73 * (lift - 0.5) * crest + 68 * lip * fold);
    const foam = wash * Math.exp(-(((x - 245) / 98) ** 2) - ((y - 120) / 66) ** 2);
    const pos = { x: flip ? 800 - px - foam * 48 : px + foam * 48, y: py - foam * 23 };
    return sheet.hits.length ? disturb(pos, sheet.hits, sheet.now) : pos;
  };
  const cut: Cut = (ink, line, x = 0, y = 0, ...coords) => {
    const start = point(x, y);
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    for (let i = 0; i < coords.length; i += 6) {
      const a = point(coords[i] ?? 0, coords[i + 1] ?? 0);
      const b = point(coords[i + 2] ?? 0, coords[i + 3] ?? 0);
      const c = point(coords[i + 4] ?? 0, coords[i + 5] ?? 0);
      ctx.bezierCurveTo(a.x, a.y, b.x, b.y, c.x, c.y);
    }
    ctx.fillStyle = ink;
    ctx.fill();
    if (line) {
      ctx.lineWidth = line;
      ctx.strokeStyle = inks.deep;
      ctx.stroke();
    }
  };
  woodcut(cut, inks, row);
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
  const palette = { ...inks, mist: pale(inks.color, inks.paper, 0.76), light: pale(inks.color, inks.paper, 0.46), shade: pale(inks.color, inks.deep, 0.47) };
  ctx.lineJoin = "round";
  for (let row = 0; row < 6; row++) {
    const { centre, period } = swell(time, row);
    for (let x = centre - period; x < 800 + period; x += period) printWave(ctx, sheet, row, x, palette);
  }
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
