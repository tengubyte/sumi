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

// Travel by whole wavelengths per loop. Neighbouring copies meet off the crest.
export function swell(time: number, row: number): { centre: number; period: number; phase: number; width: number } {
  const period = [610, 810, 893, 706, 840, 740][row] ?? 800;
  const origin = [550, 204, 285, 689, 579, 433][row] ?? 0;
  const width = [95, 82, 161, 88, 125, 80][row] ?? 100;
  const phase = tau * (time * (row === 1 ? 3 : 2) + row * 0.317 - 0.63 + (row === 4 ? 0.16 : 0));
  const x = origin + time * period + 14 * Math.sin(phase);
  return { centre: x - period * Math.floor(x / period), period, phase, width };
}

function tide(ctx: CanvasRenderingContext2D, inks: Inks, time: number, row: number): void {
  const { centre, period, phase, width } = swell(time, row);
  const flip = row === 1 || row === 4;
  const height = width * (0.56 + 0.29 * Math.cos(phase));
  ctx.save();
  ctx.translate(flip ? 800 : 0, row * 128 + 16);
  ctx.scale(flip ? -1 : 1, 1);
  const y = (x: number, depth: number): number => {
    const offset = (x - centre + depth * 47) / period;
    const u = Math.sin(Math.PI * offset) * period / (Math.PI * width);
    const peak = Math.exp(-1.6 * u * u);
    const long = 34 * Math.sin(tau * offset * 2 + row * 0.67);
    const short = 18 * Math.sin(0.018 * x - tau * time * 3 + row * 1.27);
    return (long + short) * (1 - peak) - height * peak + depth * (179 + 24 * Math.sin(x / 85 - tau * time * 2));
  };
  ctx.beginPath();
  for (let x = -4; x <= 804; x += 4) ctx.lineTo(x, y(x, 0));
  ctx.lineTo(804, 900);
  ctx.lineTo(-4, 900);
  ctx.fillStyle = inks.deep;
  ctx.fill();
  ctx.strokeStyle = inks.paper;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ribbons(ctx, inks, y, time, row);
  ctx.restore();
  if (row === 1 || row === 2 || row === 4) {
    for (let x = centre - period; x < 800 + width * 2.5; x += period) {
      if (x < -width * 2) continue;
      ctx.save();
      ctx.translate(x, y(x, 0));
      ctx.scale(width / 105, width / 105);
      foam(ctx, phase, row, inks.paper, inks.deep);
      ctx.restore();
    }
  }
  ctx.restore();
}

function ribbons(ctx: CanvasRenderingContext2D, inks: Inks, y: (x: number, depth: number) => number, time: number, row: number): void {
  // Sample the surface and the deeper current once per column. All ribbon
  // edges interpolate between them, keeping neighbouring cuts in order.
  const surface = new Float32Array(203);
  const spacing = new Float32Array(surface.length);
  for (let j = 0; j < surface.length; j++) {
    const x = 4 * j - 4;
    const top = y(x, 0);
    surface[j] = top;
    spacing[j] = y(x, 1) - top;
  }
  const cuts = [0.012, 0.05, 0.084, 0.143, 0.214, 0.32, 0.46, 0.56, 0.67, 0.79, 0.92, 1.07, 1.23, 1.43];
  cuts.forEach((d, i) => {
    ctx.beginPath();
    for (let j = 0; j < surface.length; j++) {
      ctx.lineTo(4 * j - 4, (surface[j] ?? 0) + d * (spacing[j] ?? 0));
    }
    const wide = i === 2 || i === 5 || i === 9;
    const thickness = wide ? 0.108 : 0.019 + 0.019 * noise(i + row);
    for (let j = surface.length - 1; j >= 0; j--) {
      const x = 4 * j - 4;
      const taper = 0.69 + 0.41 * Math.cos(x * 0.015 - 3 * tau * time + i);
      ctx.lineTo(x, (surface[j] ?? 0) + (d + thickness * taper) * (spacing[j] ?? 0));
    }
    ctx.fillStyle = wide || i % 3 === 1 ? inks.color : inks.paper;
    ctx.fill();
  });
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
