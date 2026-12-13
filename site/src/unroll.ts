import { SEGMENTS, STRIP_SIZE, unrollStrip } from "./unrollGeometry";
import { fitCanvas, linkProgram, uploadTexture } from "../../src/core/webgl";

/** Draws the ensō bent by `bend`: 1 is the ring as painted, 0 the stroke laid straight. */
export interface Unroller {
  draw(bend: number): void;
  dispose(): void;
}

const VERTEX = `
attribute vec4 point;
uniform vec2 centre;
uniform vec2 scale;
varying vec2 uv;
void main() {
  uv = point.zw;
  gl_Position = vec4((point.xy - centre) * scale * vec2(1.0, -1.0), 0.0, 1.0);
}`;

const FRAGMENT = `
precision mediump float;
uniform sampler2D art;
varying vec2 uv;
void main() {
  gl_FragColor = texture2D(art, uv);
}`;

export function unroller(canvas: HTMLCanvasElement, art: HTMLImageElement): Unroller | null {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true, depth: false });
  if (!gl) return null;
  const program = linkProgram(gl, VERTEX, FRAGMENT);
  if (!program) return null;
  gl.useProgram(program);
  const strip = new Float32Array(STRIP_SIZE);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, strip.byteLength, gl.DYNAMIC_DRAW);
  const st = gl.getAttribLocation(program, "point");
  gl.enableVertexAttribArray(st);
  gl.vertexAttribPointer(st, 4, gl.FLOAT, false, 0, 0);
  uploadTexture(gl, art, gl.RGBA, true);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const at = (name: string): WebGLUniformLocation | null => gl.getUniformLocation(program, name);
  return {
    draw(bend) {
      fitCanvas(gl, canvas);
      // Follows the stroke as it changes shape, so it always fills the stage with a margin.
      const { cx, cy, w, h } = unrollStrip(strip, bend);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, strip);
      const k = 0.9 * Math.min(canvas.width / w, canvas.height / h);
      gl.uniform2f(at("centre"), cx, cy);
      gl.uniform2f(at("scale"), (2 * k) / canvas.width, (2 * k) / canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2);
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
