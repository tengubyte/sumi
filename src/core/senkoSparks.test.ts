import { expect, it } from "vitest";
import { SPARK_CAPACITY, SPARK_STRIDE, sparkTrails } from "./senkoSparks.js";

function sample(time: number, progress: number, seed = 1): Float32Array {
  const buffer = new Float32Array(SPARK_CAPACITY * SPARK_STRIDE);
  const count = sparkTrails(buffer, time, progress, seed);
  return buffer.subarray(0, count * SPARK_STRIDE);
}

it("reconstructs the same spark paths after seeking", () => {
  const reference = sample(3, 0.5);
  expect(reference.length).toBeGreaterThan(0);
  expect(sample(3, 0.5, 2)).not.toEqual(reference);
  expect(sample(3, 0.5)).toEqual(reference);
});

it("keeps the bead quiet before ignition and after the drop", () => {
  expect(sample(0, 0)).toHaveLength(0);
  expect(sample(8, 1)).toHaveLength(0);
});

it("branches most densely during matsuba and stays within the batch", () => {
  const counts = [0.2, 0.5, 0.8, 0.95].map((progress): number => {
    let total = 0;
    for (let i = 0; i < 30; i++) {
      const lines = sample(i / 30, progress);
      expect(lines.every(Number.isFinite)).toBe(true);
      total += lines.length;
    }
    return total;
  });
  expect(counts.indexOf(Math.max(...counts))).toBe(1);
});
