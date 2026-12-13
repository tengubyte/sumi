import { Fluid, type Flow } from "./fluid.js";
import type { Drop, DropOptions } from "./inkDrop.js";
import type { CanvasPainter } from "./play.js";
import { random } from "./random.js";
import { rgb } from "./splatShader.js";
import { fitCanvas } from "./webgl.js";

// The simulation always steps a 60th of a second, so a run looks the same at any frame rate.
const STEP = 1 / 60;
// How dark the ink is where it is thick: 1 - exp(-STRENGTH * amount).
const STRENGTH = 2.55;

const vec = (...values: number[]): Float32Array => Float32Array.from(values);

/** A broad head entrains water on both sides. The thinner wake feeds
 * the ring after impact, so successive folds travel at different speeds. */
function land(fluid: Fluid, drop: Drop, ink: readonly number[], seed: number, swirl: number, aspect: number): void {
  const [x, top] = drop;
  const y = 1 - top;
  const drift = Math.sin(seed * 8) * swirl;
  fluid.splat("ink", vec(x, y), 0.038, vec(...ink, 1), 0.86, seed);
  fluid.splat("velocity", vec(x, y), 0.037, vec(0.022 * drift, -0.2, 0, 0));
  for (const side of [-1, 1]) {
    const rim = vec(x + side * 0.048 / aspect, y - 0.026);
    fluid.splat("velocity", rim, 0.032, vec(side * 0.06, 0.054 + side * drift * 0.02, 0, 0));
  }
  for (let k = 0; k < 5; k++) {
    const a = seed + k * 2.4;
    const at = vec(x + Math.sin(a) * 0.088 / aspect, y - 0.085 * (k + 1));
    fluid.splat("velocity", at, 0.036, vec(Math.cos(a) * swirl * 0.024, Math.sin(a) * swirl * 0.019, 0, 0));
  }
}

/**
 * The side view as a fluid: each drop sinks because ink is heavier than water, and the uneven pull
 * rolls it into a cap that breaks into curls and filaments. Returns null when the device cannot run it.
 */
export function fluidPainter(canvas: HTMLCanvasElement, gl: WebGLRenderingContext, drops: readonly Drop[], options: DropOptions, run: number): CanvasPainter | null {
  fitCanvas(gl, canvas);
  const aspect = Math.min(Math.max(canvas.clientWidth / Math.max(canvas.clientHeight, 1), 0.25), 4);
  const fluid = Fluid.open(gl, aspect);
  if (!fluid) return null;
  const seed = random(options.seed ?? 1)() * 50;
  const swirl = Math.min(Math.max(options.swirl ?? 0.6, 0), 2);
  const speed = Math.max(options.speed ?? 1, 0.05);
  const inks = drops.map(([, , , color]) => rgb(color ?? options.color ?? "#161314"));
  // A gentler pull keeps the last frame in mid water, with its curls apart, instead of piled on the floor.
  const flow: Flow = { curl: 12 * swirl, sink: 1.37, velocityDecay: 0.99, inkDecay: 0.9995 };
  let clock = 0;
  const pulses = drops.map((): number => 0);
  // A frame never runs the water backwards: a resize or a late frame only shows or catches up.
  const advance = (until: number): void => {
    while (clock < until) {
      drops.forEach((drop, i) => {
        const pulse = pulses[i] ?? 0;
        if (pulse >= 3 || clock < (drop[2] ?? 0) + pulse * 0.42) return;
        const ink = inks[i] ?? [0, 0, 0];
        const phase = seed + i * 1.7;
        if (pulse === 0) land(fluid, drop, ink, phase, swirl, aspect);
        else {
          // Two remnants peel away from the neck of the falling drop.
          const at = vec(drop[0] + 0.012 * Math.sin(phase + pulse) / aspect, 1 - drop[1]);
          const mass = 0.46 / pulse;
          fluid.splat("ink", at, 0.017, vec(...ink.map((v) => v * mass), mass), 0.6, phase);
          fluid.splat("velocity", at, 0.018, vec(0, -0.1, 0, 0));
        }
        pulses[i] = pulse + 1;
      });
      fluid.step(STEP, flow);
      clock += STEP;
    }
  };
  return {
    duration: run / speed,
    draw(seconds) {
      fitCanvas(gl, canvas);
      advance(Math.min(seconds * speed, run));
      fluid.show(STRENGTH);
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
