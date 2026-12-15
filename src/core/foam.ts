// Hand-drawn crest profiles. The open curls leave room for the ink underneath.
const plume = "M-202 46 C-91 48 -89 -53 -7 -69 C37 -78 70 -53 71 -27 C72 -6 53 5 41 -7 C34 -15 40 -27 49 -22 C39 -24 44 -9 54 -17 C67 -31 42 -55 17 -42 C-16 -25 1 12 29 5 C14 22 -12 12 -17 -1 C-25 -22 -9 -37 -3 -43 C-41 -33 -45 15 -22 24 C-34 25 -50 23 -55 6 C-68 15 -57 31 -48 30 C-64 43 -92 29 -82 7 C-110 45 -160 53 -202 46Z";
const cloud = "M-154 34 Q-97 36 -77 2 C-90 -13 -68 -33 -53 -26 C-57 -46 -30 -58 -17 -47 C-13 -76 41 -77 41 -46 C74 -52 82 -13 59 -4 C41 3 29 -18 41 -24 C35 -12 56 -8 55 -24 C54 -41 25 -37 20 -18 C16 -1 34 15 48 11 C35 31 -5 18 -7 -5 C-12 -36 15 -39 12 -50 C-20 -38 -30 -8 -22 9 C-38 7 -45 -7 -40 -19 C-52 -13 -58 4 -41 20 C-56 28 -68 17 -68 11 Q-87 44 -154 34Z";

const spill = "M-156 45 Q-104 31 -78 -6 Q-85 -17 -68 -24 C-76 -39 -54 -56 -42 -43 C-30 -79 19 -72 18 -50 C38 -60 52 -43 50 -34 C78 -37 84 2 65 13 Q75 -12 51 -10 C35 -6 58 5 47 23 C31 6 11 8 5 -13 C0 -30 14 -36 4 -41 C-19 -39 -20 -8 -3 8 Q-30 -7 -37 11 Q-30 -17 -47 -11 Q-56 -7 -54 7 Q-58 29 -100 29 Q-92 30 -84 37Z";

export function foam(ctx: CanvasRenderingContext2D, angle: number, variant: number, paper: string, deep: string): void {
  ctx.save();
  ctx.rotate(0.06 * Math.sin(angle));
  ctx.transform(1, 0, -0.23 * Math.cos(angle), 1 + 0.16 * Math.sin(angle), 0, 0);
  ctx.fillStyle = deep;
  ctx.fill(new Path2D("M-135 59 Q-66 24 -51 -23 Q-16 -69 33 -52 Q9 -42 0 -19 C-13 28 47 49 88 35 Q57 51 11 40 Q-62 18 -135 59Z"));
  ctx.fillStyle = paper;
  ctx.strokeStyle = deep;
  ctx.lineJoin = "round";
  ctx.lineWidth = 2.4;
  const cap = new Path2D(variant === 2 ? plume : variant === 4 ? spill : cloud);
  ctx.fill(cap);
  ctx.stroke(cap);
  if (variant === 2) ctx.fill(new Path2D("M-136 62 Q-79 28 -24 37 C8 42 27 57 66 49 C12 72 -29 19 -136 62Z"));
  ctx.fill(new Path2D("M-92 36 C-12 -4 21 51 65 38 C38 58 7 11 -92 36Z"));
  ctx.fillStyle = deep;
  if (variant === 2) ctx.fill(new Path2D("M-101 20 Q-57 -32 -20 -45 Q-53 -26 -66 0 Q-67 -5 -65 -9Z"));
  ctx.fillStyle = paper;
  ctx.lineWidth = 0.8;
  for (const [x, y, r] of [[-78, 4, 6], [-55, -13, 4], [-38, -39, 7], [-23, -51, 4], [25, -65, 4]] as const) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  }
  for (let i = 0; i < 11; i++) {
    const t = (angle / (2 * Math.PI) + 2 + i * 0.382) % 1;
    const x = -76 + i * 12 + 54 * t;
    const y = -24 - 39 * Math.sin(i * 0.22) - (142 + 73 * Math.cos(i * 3)) * t * (1 - t);
    ctx.beginPath();
    ctx.arc(x, y, (2.3 + i % 4) * Math.sin(Math.PI * t), 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
