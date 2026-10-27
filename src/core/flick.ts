import { inkAtGlsl } from "./dropTopGlsl.js";
import { prefersReducedMotion } from "./play.js";
import { random } from "./random.js";
import { rgb, type Hex } from "./splatShader.js";
import { SPLATTER_GLSL } from "./splatterGlsl.js";
import { coverProgram, fitCanvas } from "./webgl.js";

export interface FlickOptions {
  /** The way the ink is thrown, in degrees: 0 to the right, 90 down. Default a random way each time. */
  readonly angle?: number | undefined;
  /** 2 throws twice as far, 0.2 to 3. Default 1, about 120 px from end to end. */
  readonly size?: number | undefined;
  /** Default `#161314` (sumi). */
  readonly color?: Hex | undefined;
  /** Seconds the ink stays before it fades, which takes 0.8 more. Default 1.4. */
  readonly fadeAfter?: number | undefined;
  /** Changes the streaks and the drops. Default a new one each time. */
  readonly seed?: number | undefined;
}

// The splatter keeps its own scale, the grain and fibres it has in a box this many CSS px tall, at any window size.
const UNIT_PX = 400;
const FADE = 0.8;
// No ink lies further than this many radii from where it was thrown.
const REACH = 10.5;

const FLICK_FRAGMENT = `${SPLATTER_GLSL}
uniform float unit;
uniform float fade;
${inkAtGlsl("flick")}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / unit;
  float a = inkAt(p, drops[0].xy, look.x, look.y, look.z, time, fibres(p), 1.0 / unit) * fade;
  gl_FragColor = vec4(colors[0] * a, a);
}`;

interface Burst {
  /** Where it was thrown on the page, in CSS px, so the ink stays put when the page scrolls. */
  readonly x: number;
  readonly y: number;
  readonly start: number;
  readonly angle: number;
  readonly radius: number;
  readonly seed: number;
  readonly color: readonly [number, number, number];
  readonly hold: number;
}

interface Stage {
  readonly canvas: HTMLCanvasElement;
  readonly gl: WebGLRenderingContext;
  readonly at: (name: string) => WebGLUniformLocation | null;
  bursts: Burst[];
  request: number;
}

// One canvas over the window serves every flick, and leaves once the last of the ink has faded.
let stage: Stage | null = null;

function close(): void {
  if (!stage) return;
  cancelAnimationFrame(stage.request);
  stage.gl.getExtension("WEBGL_lose_context")?.loseContext();
  stage.canvas.remove();
  stage = null;
}

function frame(now: number): void {
  if (!stage) return;
  const { canvas, gl, at } = stage;
  const t = now / 1000;
  stage.bursts = stage.bursts.filter((b) => t - b.start < b.hold + FADE);
  if (stage.bursts.length === 0) {
    close();
    return;
  }
  fitCanvas(gl, canvas);
  const scale = canvas.width / Math.max(canvas.clientWidth, 1);
  const unit = UNIT_PX * scale;
  gl.disable(gl.SCISSOR_TEST);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.SCISSOR_TEST);
  gl.uniform2f(at("size"), canvas.width, canvas.height);
  gl.uniform1f(at("unit"), unit);
  for (const b of stage.bursts) {
    const age = t - b.start;
    const [cx, cy] = [(b.x - window.scrollX) * scale, (b.y - window.scrollY) * scale];
    // Each throw is drawn only round itself.
    const r = b.radius * REACH * unit;
    gl.scissor(Math.floor(cx - r), Math.floor(canvas.height - cy - r), Math.ceil(2 * r), Math.ceil(2 * r));
    gl.uniform4f(at("drops"), cx / unit, cy / unit, 0, 1);
    gl.uniform3f(at("look"), b.radius, b.angle, b.seed);
    gl.uniform3f(at("colors"), ...b.color);
    gl.uniform1f(at("time"), Math.max(age, 0));
    gl.uniform1f(at("fade"), 1 - Math.min(Math.max((age - b.hold) / FADE, 0), 1));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  stage.request = requestAnimationFrame(frame);
}

function open(): Stage | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return null;
  const at = coverProgram(gl, FLICK_FRAGMENT);
  if (!at) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return null;
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:2147483647;pointer-events:none";
  canvas.addEventListener("webglcontextlost", close);
  document.body.append(canvas);
  return { canvas, gl, at, bursts: [], request: requestAnimationFrame(frame) };
}

/**
 * Throws a flick of ink from a point in the window, such as a click: `inkFlick(event)`. Streaks fan out along
 * the throw and end in drops, the ink holds, then fades. The ink stays on its spot of the page as it scrolls.
 * It draws on one canvas over the window that clicks pass through, removed once the ink has gone. Reduced
 * motion or no WebGL does nothing. At most twelve flicks show at once; a new one replaces the oldest.
 */
export function inkFlick(at: { readonly clientX: number; readonly clientY: number }, options: FlickOptions = {}): void {
  if (prefersReducedMotion()) return;
  stage ??= open();
  if (!stage) return;
  const angle = options.angle ?? Math.random() * 360;
  const size = Math.min(Math.max(options.size ?? 1, 0.2), 3);
  stage.bursts = stage.bursts.slice(-11).concat({
    x: at.clientX + window.scrollX,
    y: at.clientY + window.scrollY,
    start: performance.now() / 1000,
    angle: (angle * Math.PI) / 180,
    radius: 0.05 * size,
    seed: random(options.seed ?? Math.random() * 1000)() * 50,
    color: rgb(options.color ?? "#161314"),
    hold: Math.max(options.fadeAfter ?? 1.4, 0),
  });
}
