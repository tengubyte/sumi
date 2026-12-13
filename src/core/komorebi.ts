import { canopy } from "./canopy.js";
import { KOMOREBI_FRAGMENT } from "./komorebiGlsl.js";
import { loopInView, playCanvas, prefersReducedMotion, type CanvasPainter } from "./play.js";
import { random } from "./random.js";
import { rgb, type Hex } from "./splatShader.js";
import { coverProgram, drawCover, fitCanvas, uploadTexture } from "./webgl.js";

export interface KomorebiOptions {
  /**
   * The sun as [azimuth, elevation] in degrees. The azimuth is the way the light falls across the page, 0 to
   * the right and 90 down; a low elevation, toward 20, stretches the light. Default `[35, 55]`.
   */
  readonly sun?: readonly [azimuth: number, elevation: number] | undefined;
  /** The pointer moves the sun: across the canvas turns it, down the canvas lowers it. Default true. */
  readonly follow?: boolean | undefined;
  /** The paper under the leaves. Default `#efe8dc`. */
  readonly paper?: Hex | undefined;
  /** Changes the leaves. Default 1. */
  readonly seed?: number | undefined;
  /** How fast the wind moves the leaves. Default 1. */
  readonly speed?: number | undefined;
  /** Seconds to wait after the canvas scrolls into view. Default 0. */
  readonly delay?: number | undefined;
}

const RAD = Math.PI / 180;

/**
 * The sun, in radians, for a pointer at shares x, y of the canvas: across turns it up to 72° either way of
 * `azimuth`, and down lowers it from 83° to 20°.
 */
export function sunFor(azimuth: number, x: number, y: number): [azimuth: number, elevation: number] {
  const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);
  return [(azimuth + (clamp(x, -0.5, 1.5) - 0.5) * 143) * RAD, (83 - 63 * clamp(y, 0, 1)) * RAD];
}

/** Returns null when WebGL or the shader is unavailable. `sun` is read on every frame. */
export function komorebiPainter(canvas: HTMLCanvasElement, sun: () => readonly [number, number], options: KomorebiOptions = {}, still = false): CanvasPainter | null {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const at = coverProgram(gl, KOMOREBI_FRAGMENT);
  if (!at) return null;
  uploadTexture(gl, canopy(options.seed ?? 1), gl.RGBA, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.uniform1i(at("leaves"), 0);
  gl.uniform1f(at("seed"), random(options.seed ?? 1)() * 50);
  gl.uniform3fv(at("paper"), rgb(options.paper ?? "#efe8dc"));
  const speed = Math.max(options.speed ?? 1, 0);
  const [uSize, uTime, uSun] = [at("size"), at("time"), at("sun")];
  return {
    duration: still ? 0 : Infinity,
    draw(seconds) {
      fitCanvas(gl, canvas);
      gl.uniform2f(uSize, canvas.width, canvas.height);
      // A still frame is a moment into the wind, not its very start.
      gl.uniform1f(uTime, still ? 4 : 4 + seconds * speed);
      gl.uniform2f(uSun, ...sun());
      drawCover(gl);
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

/**
 * Casts sunlight through swaying leaves onto `canvas` while it is on screen: soft sun disks and overlapping
 * patches on cool shade, opening and shutting in the wind. The pointer turns and lowers the sun, which
 * stretches the light and slides the layers of leaves past each other. Size the canvas with CSS and lay
 * content over it. Reduced motion shows one still frame; no WebGL draws nothing. Returns the cleanup.
 */
export function castKomorebi(canvas: HTMLCanvasElement, options: KomorebiOptions = {}): () => void {
  const [azimuth, elevation] = options.sun ?? [35, 55];
  const rest: [number, number] = [azimuth * RAD, elevation * RAD];
  if (prefersReducedMotion()) return playCanvas(canvas, () => komorebiPainter(canvas, () => rest, options, true));
  const now: [number, number] = [...rest];
  let target = rest;
  // The sun eases toward the pointer, so a quick move sweeps the light instead of jumping it.
  const sun = (): readonly [number, number] => {
    now[0] += (target[0] - now[0]) * 0.06;
    now[1] += (target[1] - now[1]) * 0.06;
    return now;
  };
  const move = (event: PointerEvent): void => {
    const box = canvas.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    target = sunFor(azimuth, (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
  };
  if (options.follow !== false) window.addEventListener("pointermove", move);
  const stop = loopInView(canvas, () => komorebiPainter(canvas, sun, options), options.delay ?? 0);
  return () => {
    window.removeEventListener("pointermove", move);
    stop();
  };
}
