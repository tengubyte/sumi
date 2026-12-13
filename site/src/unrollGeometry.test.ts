import { describe, expect, it } from "vitest";
import { SEGMENTS, STRIP_SIZE, unrollStrip } from "./unrollGeometry";

describe("unrollStrip", () => {
  it("keeps the centre line length and the source coordinates throughout the motion", () => {
    const strip = new Float32Array(STRIP_SIZE);
    const flat = unrollStrip(strip, 0);
    const original = strip.slice();
    expect(flat.h).toBe(152);
    for (const bend of [0.1, 0.42, 0.75, 1]) {
      unrollStrip(strip, bend);
      let length = 0;
      const centre = (index: number): number => ((strip[index] ?? 0) + (strip[index + 4] ?? 0)) / 2;
      for (let i = 8; i < strip.length; i += 8) {
        length += Math.hypot(centre(i) - centre(i - 8), centre(i + 1) - centre(i - 7));
      }
      expect(length).toBeCloseTo(flat.w, 2);
      expect(strip.filter((_, i) => i % 4 >= 2)).toEqual(original.filter((_, i) => i % 4 >= 2));
    }
  });

  it("leaves the first half flat while the far end still curves", () => {
    const strip = new Float32Array(STRIP_SIZE);
    unrollStrip(strip, 0.5);
    expect(strip[1 + SEGMENTS * 4]).toEqual(strip[1]);
    expect(strip[1 + SEGMENTS * 8]).not.toEqual(strip[1]);
  });
});
