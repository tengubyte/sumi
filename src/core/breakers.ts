import { drawFoam, noise, type Inks } from "./foam.js";

type Brush = CanvasRenderingContext2D;
const tau = 2 * Math.PI;

// A ridge in sheet coordinates. The lip travels farther than the trough,
// then curls down as the next swell lifts the water behind it.
export function wavePhase(time: number, offset: number): { lift: number; pitch: number } {
  const angle = tau * (time + offset);
  return { lift: 0.5 + 0.5 * Math.cos(angle), pitch: 0.5 + 0.5 * Math.cos(angle - 0.85) };
}

function ridge(ctx: Brush, inks: Inks, time: number, seed: number, height: number, curl: number): void {
  const { deep, paper } = inks;
  const { lift, pitch } = wavePhase(time, seed);
  const h = height * (0.59 + 0.41 * lift);
  const reach = curl * (0.22 + 0.78 * pitch);
  const fall = curl * (0.14 + 0.65 * pitch + 0.49 * (1 - lift));
  const phase = tau * (time + seed);
  const drift = 55 * Math.sin(phase);
  ctx.save();
  ctx.translate(drift, -h);

  // Clip both families of cuts to the same silhouette.
  ctx.beginPath();
  ctx.moveTo(-1400, h);
  ctx.bezierCurveTo(-320, h + 45, -285 - h * 0.2, h + 15, -166, h * 0.48);
  ctx.bezierCurveTo(-115, h * 0.14, -66, 0, 0, 0);
  ctx.bezierCurveTo(reach * 0.73, 0, reach + 12, fall * 0.54, reach, fall);
  ctx.bezierCurveTo(reach - 25, fall - 58, -34, fall - 38, 14, h * 0.76);
  ctx.bezierCurveTo(89, h + 147, 302, h - 60, 480, h - 69);
  ctx.bezierCurveTo(694, h - 79, 704, h + 38, 1400, h);
  ctx.lineTo(1400, 2000);
  ctx.lineTo(-1400, 2000);
  ctx.closePath();
  ctx.fillStyle = deep;
  ctx.fill();
  ctx.strokeStyle = paper;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  bands(ctx, inks, h, reach, fall, phase, seed);
  ctx.restore();
  drawFoam(ctx, inks, { h, reach, fall, phase, curl, seed, time });
  ctx.restore();
}

function bands(ctx: Brush, { deep, color, paper }: Inks, h: number, reach: number, fall: number, phase: number, seed: number): void {
  for (let i = 40; i >= 0; i--) {
    const d = 5 + i * 6.7 + 2.2 * Math.sin(phase + i / 3);
    const n = noise(i + seed);
    // The face hides the descending side of each submerged ridge.
    ctx.beginPath();
    ctx.moveTo(-1400, h + d * 1.65);
    ctx.bezierCurveTo(-300, h + d * 1.6, -316 + d, h + d, -166 + d, h * 0.48 + d * 0.46);
    ctx.bezierCurveTo(-115 + d, h * 0.14 + d * 0.52, -66 + d, d * 0.2, reach + d, d * 0.3);
    ctx.strokeStyle = i % 8 === 0 ? paper : color;
    ctx.lineWidth = i % 7 === 3 ? 14 : 1 + n * n * 6;
    ctx.globalAlpha = 0.45 + 0.55 * n;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (let i = 27; i >= 0; i--) {
    const d = 4 + i * 10 + 2 * Math.sin(phase + i * 0.34);
    const y = h + d;
    ctx.beginPath();
    ctx.moveTo(reach, fall);
    ctx.bezierCurveTo(reach - 25, fall - 58 - 0.42 * d, -34 - d * 0.66, fall - 38 - d * 0.64, 14 - d * 0.6, h * 0.76 + d * 0.36);
    ctx.bezierCurveTo(89 - d * 0.2, y + 147, 302, y - 60, 480, y - 69);
    ctx.bezierCurveTo(694, y - 79, 704, y + 38, 1400, y);
    ctx.strokeStyle = deep;
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.strokeStyle = i % 8 === 0 ? paper : color;
    ctx.lineWidth = i % 5 === 2 ? 10 : 1 + 4 * noise(i);
    ctx.stroke();
  }
}

export function drawBreakers(ctx: Brush, inks: Inks, time: number): void {
  const { width, height } = ctx.canvas;
  ctx.save();
  const scale = Math.max(width / 800, height / 600);
  ctx.translate(width / 2 - 400 * scale, height / 2 - 300 * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = inks.deep;
  ctx.fillRect(0, 0, 800, 600);
  const layer = (x: number, y: number, scale: number, seed: number, h: number, curl: number): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, Math.abs(scale));
    ridge(ctx, inks, time, seed, h, curl);
    ctx.restore();
  };
  // The distant swells have no breaking lips. Their spacing opens towards the viewer.
  for (let i = 0; i < 40; i++) {
    const y = i * 6 - 68;
    const shift = 80 * Math.sin(tau * time + i * 0.09);
    ctx.beginPath();
    ctx.moveTo(-10, y);
    ctx.bezierCurveTo(164 + shift, y - 109, 281, y + 112, 460, y + 31);
    ctx.bezierCurveTo(560, y - 19, 704 + shift, y - 90, 810, y);
    ctx.strokeStyle = i % 11 === 0 ? inks.paper : inks.color;
    ctx.lineWidth = 1 + 4 * noise(i);
    ctx.stroke();
  }
  layer(644, 206, -0.83, 0.26, 165, 78);
  layer(191, 404, 1.1, 0, 251, 139);
  layer(665, 517, -0.94, 0.82, 202, 114);
  layer(-165, 698, 1.13, 0.13, 151, 71);
  ctx.restore();
}
