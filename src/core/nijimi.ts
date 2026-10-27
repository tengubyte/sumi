import { NIJIMI_FRAGMENT, TRAIL_POINTS } from "./nijimiGlsl.js";
import { prefersReducedMotion } from "./play.js";
import { random } from "./random.js";
import { rgb, type Hex } from "./splatShader.js";
import { coverProgram, drawCover, fitCanvas } from "./webgl.js";

export interface TrailOptions {
  /** Follow the pointer over this positioned element instead of the whole window. */
  readonly within?: HTMLElement | undefined;
  /** Default `#161314` (sumi). */
  readonly color?: Hex | undefined;
  /** 2 lays a line twice as wide, 0.3 to 3. Default 1. */
  readonly size?: number | undefined;
  /** Seconds the ink lasts before it has faded. Default 2.6. */
  readonly life?: number | undefined;
  /** Changes the rough edge and the hair streaks. Default 1. */
  readonly seed?: number | undefined;
}

/** A point of the trail: x, y in CSS px and the second it was laid. */
export type TrailPoint = readonly [x: number, y: number, t: number];

/**
 * Adds a point to `trail`, oldest first, when the pointer has moved 10 CSS px or rested 0.35 s, so a pause
 * leaves points that pool ink. Keeps at most the shader's 64 and none older than `life`. Returns the trail.
 */
export function addPoint(trail: readonly TrailPoint[], point: TrailPoint, life: number): TrailPoint[] {
  const last = trail.at(-1);
  const [x, y, t] = point;
  if (last && Math.hypot(x - last[0], y - last[1]) < 10 && t - last[2] < 0.35) return [...trail];
  return [...trail, point].filter((one) => t - one[2] <= life).slice(-TRAIL_POINTS);
}

/**
 * Lets the pointer drag a wet brush across the window, or across `within`: slow strokes lay a wide, wet line
 * and pool where it rests, fast ones run dry and break into streaks, a grey halo wicks into the fibres, and
 * the ink fades by `life`. It draws on a canvas laid over the page that clicks pass through, and only while
 * some ink shows. Reduced motion or no WebGL does nothing. Returns the cleanup.
 */
export function inkTrail(options: TrailOptions = {}): () => void {
  if (prefersReducedMotion()) return () => undefined;
  const within = options.within;
  const host: HTMLElement | Window = within ?? window;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = `position:${within ? "absolute" : "fixed"};inset:0;width:100%;height:100%;z-index:${within ? "1" : "2147483647"};pointer-events:none`;
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  const at = gl ? coverProgram(gl, NIJIMI_FRAGMENT) : null;
  if (!gl || !at) return () => undefined;
  (within ?? document.body).append(canvas);
  const life = Math.max(options.life ?? 2.6, 0.2);
  gl.uniform1f(at("life"), life);
  gl.uniform1f(at("seed"), random(options.seed ?? 1)() * 50);
  gl.uniform1f(at("weight"), Math.min(Math.max(options.size ?? 1, 0.3), 3));
  gl.uniform3fv(at("ink"), rgb(options.color ?? "#161314"));
  const [uSize, uCss, uTime, uPts, uCount] = [at("size"), at("css"), at("time"), at("pts"), at("count")];
  const origin = performance.now() / 1000;
  const packed = new Float32Array(TRAIL_POINTS * 3);
  // The trail is kept in page px for the window, so the ink stays on its spot as the page scrolls.
  let trail: TrailPoint[] = [];
  let last: TrailPoint = [0, 0, -Infinity];
  let request = 0;
  const draw = (): void => {
    const t = performance.now() / 1000 - origin;
    // A resting pointer sends no events, but the brush keeps bleeding ink into the spot for a while.
    trail = t - last[2] < 1.5 ? addPoint(trail, [last[0], last[1], t], life) : trail.filter((one) => t - one[2] <= life);
    fitCanvas(gl, canvas);
    const heightCss = Math.max(canvas.clientHeight, 1);
    const [sx, sy] = within ? [0, 0] : [window.scrollX, window.scrollY];
    packed.fill(0);
    trail.forEach(([x, y, laid], i) => {
      packed.set([(x - sx) / heightCss, (y - sy) / heightCss, laid], i * 3);
    });
    gl.uniform2f(uSize, canvas.width, canvas.height);
    gl.uniform1f(uCss, 1 / heightCss);
    gl.uniform1f(uTime, t);
    gl.uniform3fv(uPts, packed);
    gl.uniform1f(uCount, trail.length);
    drawCover(gl);
    request = trail.length > 0 ? requestAnimationFrame(draw) : 0;
  };
  const move = (event: Event): void => {
    if (!(event instanceof PointerEvent)) return;
    const box = within?.getBoundingClientRect();
    const [x, y] = box ? [event.clientX - box.left, event.clientY - box.top] : [event.clientX + window.scrollX, event.clientY + window.scrollY];
    last = [x, y, performance.now() / 1000 - origin];
    trail = addPoint(trail, last, life);
    if (request === 0) request = requestAnimationFrame(draw);
  };
  host.addEventListener("pointermove", move);
  // Chrome paints a canvas whose WebGL context was released as a white box, so the canvas leaves the page too.
  const stop = (): void => {
    host.removeEventListener("pointermove", move);
    cancelAnimationFrame(request);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.remove();
  };
  canvas.addEventListener("webglcontextlost", stop);
  return stop;
}
