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

// Draw the outside and inside of a tightening spiral. The end winds in as the
// lip falls, leaving a tapered paper cut around the blue hollow.
function curl(ctx: Brush, x: number, y: number, radius: number, sweep: number): void {
  const edge = (i: number, inside: boolean): void => {
    const t = i / 36;
    const angle = sweep * t - Math.PI / 2;
    const r = radius * (1 - 0.76 * t - (inside ? 0.46 * (1 - t) : 0));
    ctx.lineTo(x + r * Math.cos(angle), y + r * Math.sin(angle));
  };
  for (let i = 0; i <= 36; i++) edge(i, false);
  for (let i = 36; i >= 0; i--) edge(i, true);
}

function spray(ctx: Brush, phase: number, variant: number): void {
  for (let i = 0; i < 21; i++) {
    // Each drop follows a short arc from its own launch position.
    const launch = i < 8 ? 0.02 + i * 0.12 : 1.37 + (i - 8) * 0.057;
    const elapsed = (phase - launch + 2 * tau) % tau;
    const t = elapsed / (1.2 + 0.48 * Math.cos(i * 7));
    if (t >= 1) continue;
    const rise = i < 8 ? -47 : 7;
    const x = (i < 8 ? -41 + 10 * i : 64) + t * (50 + 42 * Math.sin(i * 4 + variant));
    const y = rise + t * 37 - (120 + 74 * Math.cos(i * 3)) * t * (1 - t);
    ctx.beginPath();
    ctx.arc(x, y, (1.6 + i % 4) * Math.sin(Math.PI * t), 0, tau);
    ctx.fill();
    ctx.stroke();
  }
}

export function foam(ctx: Brush, phase: number, variant: number, paper: string, deep: string): void {
  const { lift, reach, fold, wash } = lipMotion(phase);
  const h = 19 + 40 * lift + 11 * reach;
  const tip = -12 + 47 * reach;
  const r = 12 + 29 * reach + (variant === 2 ? 7 : 0);
  const drop = 14 * fold;
  ctx.fillStyle = deep;
  ctx.beginPath();
  ctx.moveTo(-145, 68);
  ctx.bezierCurveTo(-72, 47, -85, -h, tip, -h);
  ctx.bezierCurveTo(tip + r, -h, tip - 95, 30, 95, 41);
  ctx.quadraticCurveTo(-24, 4, -145, 68);
  ctx.fill();
  ctx.fillStyle = paper;
  ctx.strokeStyle = deep;
  ctx.lineWidth = 1.7;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(-168, 53 + 28 * lift);
  ctx.bezierCurveTo(-91, 53, -72, -h - drop, tip, -h + drop);
  curl(ctx, tip, -h + drop + r, r, 1.7 + 2.8 * reach + 1.64 * fold);
  ctx.bezierCurveTo(tip - 54, -h + 0.51 * r, tip - 42, 21 + drop, tip - 9, 19 + drop);
  ctx.quadraticCurveTo(tip - 50, 40 + drop, tip - 57, -h + 26);
  ctx.quadraticCurveTo(-72, 10, -43, 31 + 6 * fold);
  ctx.quadraticCurveTo(-76, 35, -79, 12);
  ctx.quadraticCurveTo(-111, 63, -168, 53 + 28 * lift);
  ctx.fill();
  ctx.stroke();
  // Smaller lobes spill after the main tip has already started falling.
  const count = variant === 2 ? 3 : variant === 4 ? 5 : 4;
  for (let i = 0; i < count; i++) {
    const u = (i + 1) / (count + 1);
    const delayed = lipMotion(phase - 0.23 * i);
    const x = tip - 115 * u;
    const y = -h + drop + (h + 39) * u * u;
    ctx.beginPath();
    ctx.arc(x, y, (variant === 2 ? 4 : 9) + 7 * delayed.fold, 0, tau);
    ctx.fill();
  }
  ctx.lineWidth = 0.68;
  spray(ctx, phase, variant);
  wake(ctx, phase, wash, lift);
}

function wake(ctx: Brush, phase: number, wash: number, lift: number): void {
  const end = 24 + 104 * wash;
  ctx.beginPath();
  ctx.moveTo(-148, 42 + lift * 40);
  ctx.bezierCurveTo(-64, 6, -18, 46, end, 41 + wash * 20);
  ctx.bezierCurveTo(-20, 72, -49, 14, -148, 42 + lift * 40);
  ctx.fill();
  ctx.save();
  ctx.globalAlpha = wash;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.arc(31 + i * 9 - 12 * Math.cos(phase), 42 + 9 * Math.sin(i + phase), 2 + 4 * (1 + Math.cos(i * 4)), 0, tau);
    ctx.fill();
  }
  ctx.restore();
}
