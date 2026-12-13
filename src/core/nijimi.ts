import { addPoint, Trail, TRAIL_CAPACITY, TRAIL_STRIDE, trailVertices, type TrailPoint } from "./nijimiGeometry.js";
import { NIJIMI_FRAGMENT, NIJIMI_VERTEX } from "./nijimiGlsl.js";
import { prefersReducedMotion } from "./play.js";
import { random } from "./random.js";
import { rgb, type Hex } from "./splatShader.js";
import { fitCanvas, linkProgram } from "./webgl.js";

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

export { addPoint, type TrailPoint };

function trailRenderer(gl: WebGLRenderingContext, options: TrailOptions, life: number): ((points: TrailPoint[], time: number) => void) | null {
  const program = linkProgram(gl, NIJIMI_VERTEX, NIJIMI_FRAGMENT);
  if (!program) return null;
  gl.useProgram(program);
  const data = new Float32Array(TRAIL_CAPACITY);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (const [name, count, offset] of [["startPoint", 4, 0], ["endPoint", 4, 4], ["corner", 3, 8]] as const) {
    const index = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, count, gl.FLOAT, false, TRAIL_STRIDE * 4, offset * 4);
  }
  gl.enable(gl.BLEND);
  const max = gl.getExtension("EXT_blend_minmax");
  if (max) gl.blendEquation(max.MAX_EXT);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const at = (name: string): WebGLUniformLocation | null => gl.getUniformLocation(program, name);
  gl.uniform1f(at("life"), life);
  gl.uniform1f(at("seed"), random(options.seed ?? 1)() * 50);
  gl.uniform1f(at("weight"), Math.min(Math.max(options.size ?? 1, 0.3), 3));
  gl.uniform3fv(at("ink"), rgb(options.color ?? "#161314"));
  const viewport = at("viewport"), scroll = at("scroll"), clock = at("time"), px = at("px");
  return (points, time): void => {
    const canvas = gl.canvas as HTMLCanvasElement;
    fitCanvas(gl, canvas);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const count = trailVertices(points, data);
    if (!count) return;
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, count * TRAIL_STRIDE));
    gl.uniform2f(viewport, Math.max(1, canvas.clientWidth), Math.max(1, canvas.clientHeight));
    gl.uniform2f(scroll, options.within ? 0 : window.scrollX, options.within ? 0 : window.scrollY);
    gl.uniform1f(px, canvas.clientWidth / canvas.width);
    gl.uniform1f(clock, time);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  };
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
  const life = Math.max(options.life ?? 2.6, 0.2);
  const render = gl && trailRenderer(gl, options, life);
  if (!gl || !render) return () => undefined;
  (within ?? document.body).append(canvas);
  const origin = performance.now() / 1000;
  const seconds = (): number => performance.now() / 1000 - origin;
  const trail = new Trail(life);
  let request = 0;
  const draw = (): void => {
    const time = seconds();
    const points = trail.frame(time);
    render(points, time);
    request = points.length ? requestAnimationFrame(draw) : 0;
  };
  const leave = (): void => { trail.leave(seconds()); };
  const move = (event: Event): void => {
    if (!(event instanceof PointerEvent)) return;
    const box = within?.getBoundingClientRect();
    const [x, y] = box ? [event.clientX - box.left, event.clientY - box.top] : [event.clientX + window.scrollX, event.clientY + window.scrollY];
    trail.move(x, y, seconds());
    if (request === 0) request = requestAnimationFrame(draw);
  };
  host.addEventListener("pointermove", move);
  host.addEventListener("pointerleave", leave);
  host.addEventListener("pointercancel", leave);
  // Chrome paints a canvas whose WebGL context was released as a white box, so the canvas leaves the page too.
  const stop = (): void => {
    canvas.removeEventListener("webglcontextlost", stop);
    host.removeEventListener("pointermove", move);
    host.removeEventListener("pointerleave", leave);
    host.removeEventListener("pointercancel", leave);
    cancelAnimationFrame(request);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.remove();
  };
  canvas.addEventListener("webglcontextlost", stop);
  return stop;
}
