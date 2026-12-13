import { SPARK_FRAGMENT, SPARK_VERTEX } from "./senkoGlsl.js";
import { SPARK_CAPACITY, SPARK_STRIDE, sparkTrails } from "./senkoSparks.js";
import { linkProgram } from "./webgl.js";

const QUAD = [[0, -1], [0, 1], [1, -1], [1, -1], [0, 1], [1, 1]] as const;

type Draw = (time: number, progress: number, cssHeight: number) => void;

/** Batch every visible fork into one additive pass over the glowing bead. */
export function sparkRenderer(gl: WebGLRenderingContext, seed: number): Draw | null {
  const program = linkProgram(gl, SPARK_VERTEX, SPARK_FRAGMENT);
  if (!program) return null;
  const buffer = gl.createBuffer();
  const ends = gl.getAttribLocation(program, "ends");
  const style = gl.getAttribLocation(program, "style");
  const scale = gl.getUniformLocation(program, "scale");
  const lines = new Float32Array(SPARK_CAPACITY * SPARK_STRIDE);
  const vertices = new Float32Array(SPARK_CAPACITY * 6 * 8);
  return (time, progress, cssHeight): void => {
    const count = sparkTrails(lines, time, progress, seed);
    if (!count) return;
    let offset = 0;
    for (let i = 0; i < count; i++) {
      const line = lines.subarray(i * SPARK_STRIDE, (i + 1) * SPARK_STRIDE);
      for (const [x, y] of QUAD) {
        vertices.set(line, offset);
        vertices[offset + 6] = x;
        vertices[offset + 7] = y;
        offset += 8;
      }
    }
    gl.useProgram(program);
    gl.uniform2f(scale, gl.drawingBufferHeight / gl.drawingBufferWidth, 1 / cssHeight);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices.subarray(0, offset), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(ends);
    gl.enableVertexAttribArray(style);
    gl.vertexAttribPointer(ends, 4, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(style, 4, gl.FLOAT, false, 32, 16);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.TRIANGLES, 0, count * 6);
    gl.disable(gl.BLEND);
    gl.disableVertexAttribArray(ends);
    gl.disableVertexAttribArray(style);
  };
}
