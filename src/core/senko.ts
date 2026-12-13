import { sparkRenderer } from "./senkoRenderer.js";
import { loopInView, prefersReducedMotion, type CanvasPainter } from "./play.js";
import { random } from "./random.js";
import { SENKO_FRAGMENT } from "./senkoGlsl.js";
import { COVER_VERTEX, drawCover, fitCanvas, linkProgram } from "./webgl.js";

export interface SenkoOptions {
  /** How far the load has come, 0 to 1. Leave it out and the sparkler burns down by itself over `duration`. */
  readonly progress?: number | undefined;
  /** Seconds a sparkler left to itself takes to burn down. Default 8. */
  readonly duration?: number | undefined;
  /** Called once, when the bead has dropped, 0.6 s after `progress` reaches 1, on screen or not. Left to itself, once it has burned down on screen. */
  readonly onDone?: (() => void) | undefined;
  /** Changes the sparks. Default 1. */
  readonly seed?: number | undefined;
  /** Seconds to wait after the canvas scrolls into view. Default 0. */
  readonly delay?: number | undefined;
}

/** A lit sparkler: move it on with `progress`, put it out with `stop`. */
export interface SenkoHandle {
  progress(value: number): void;
  stop(): void;
}

/** Seconds the bead takes to drop once the load is done. */
export const DROP_SECONDS = 0.6;

/** Returns null when WebGL or the shader is unavailable. `state` is read on every frame. */
export function senkoPainter(canvas: HTMLCanvasElement, state: (seconds: number) => readonly [progress: number, fall: number], seed = 1, still = false): CanvasPainter | null {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const program = linkProgram(gl, COVER_VERTEX, SENKO_FRAGMENT);
  const sparks = sparkRenderer(gl, seed);
  if (!program || !sparks) return null;
  gl.useProgram(program);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  const at = (name: string): WebGLUniformLocation | null => gl.getUniformLocation(program, name);
  gl.uniform1f(at("seed"), random(seed)() * 50);
  const [uSize, uCss, uTime, uProgress, uFall] = [at("size"), at("css"), at("time"), at("progress"), at("fall")];
  return {
    duration: Infinity,
    draw(seconds) {
      fitCanvas(gl, canvas);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      const [progress, fall] = state(seconds);
      gl.uniform2f(uSize, canvas.width, canvas.height);
      gl.uniform1f(uCss, 1 / Math.max(canvas.clientHeight, 1));
      // With reduced motion the sparks hold one moment and the bead is simply gone when the load is done.
      gl.uniform1f(uTime, still ? 3.3 : seconds);
      gl.uniform1f(uProgress, progress);
      gl.uniform1f(uFall, still && fall >= 0 ? DROP_SECONDS : fall);
      drawCover(gl);
      if (fall < 0) sparks(still ? 3.3 : seconds, progress, Math.max(1, canvas.clientHeight));
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

/**
 * Lights a senko hanabi sparkler on `canvas`, for a loader on a dark page. The progress runs its stages: the
 * molten bead swells, a few sparks pop, sparks fork like pine needles, long sparks droop like willow, single
 * sparks drop off. At 1 the bead drops and `onDone` is called. Without `progress` it burns down by itself.
 * It draws while the canvas is on screen; size it with CSS, about square. Reduced motion holds the sparks
 * still. No WebGL draws nothing, so keep a text fallback for the load. Returns the handle.
 */
export function lightSenko(canvas: HTMLCanvasElement, options: SenkoOptions = {}): SenkoHandle {
  const clamp01 = (v: number): number => Math.min(Math.max(v, 0), 1);
  const alone = options.progress === undefined;
  const duration = Math.max(options.duration ?? 8, 0.1);
  let progress = clamp01(options.progress ?? 0);
  let doneAt = -1;
  let called = false;
  let timer = 0;
  const done = (): void => {
    if (called) return;
    called = true;
    options.onDone?.();
  };
  const state = (seconds: number): [number, number] => {
    if (alone) progress = clamp01(seconds / duration);
    if (progress >= 1 && doneAt < 0) doneAt = seconds;
    const fall = doneAt < 0 ? -1 : seconds - doneAt;
    if (alone && fall >= DROP_SECONDS) done();
    return [progress, fall];
  };
  const still = prefersReducedMotion();
  const stop = loopInView(canvas, () => senkoPainter(canvas, state, options.seed ?? 1, still), options.delay ?? 0);
  const handle: SenkoHandle = {
    progress(value) {
      if (alone) return;
      progress = clamp01(value);
      // A timer, not the drawing, so a load still finishes off screen or without WebGL.
      if (progress >= 1 && timer === 0) timer = window.setTimeout(done, DROP_SECONDS * 1000);
    },
    stop() {
      window.clearTimeout(timer);
      stop();
    },
  };
  handle.progress(progress);
  return handle;
}
