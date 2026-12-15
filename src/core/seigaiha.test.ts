import { current } from "./breakers";
import { describe, expect, it } from "vitest";
import { waveLayout } from "./seigaiha";

describe("waveLayout", () => {
  it("fits the requested number of wave diameters across the print", () => {
    expect(waveLayout(640, 480, 5).radius).toBe(64);
    expect(waveLayout(640, 480, 10).radius).toBe(32);
  });

  it("covers the edges and bounds the number of waves on tall or narrow surfaces", () => {
    for (const [width, height] of [[100, 4000], [4000, 100], [0, 0], [640, 480]] as const) {
      for (const columns of [0, 5, 1000, NaN]) {
        const { radius, rows, across } = waveLayout(width, height, columns);
        expect((2 * across - 1) * radius).toBeGreaterThanOrEqual(width);
        expect(rows * radius * 0.56).toBeGreaterThanOrEqual(height + radius);
        expect(rows * across).toBeLessThan(1100);
      }
    }
  });
});

describe("moving water", () => {
  it("joins the start and end of each current without a jump", () => {
    for (let row = 0; row < 6; row++) {
      for (const x of [0, 217, 400, 800]) {
        const phase = row * 2.23;
        expect(current(x, phase, row)).toBeCloseTo(current(x, phase + 2 * Math.PI, row));
      }
    }
  });

  it("changes the contour across the sheet during the cycle", () => {
    const change = (x: number): number => current(x, Math.PI / 2, 0) - current(x, 0, 0);
    expect(change(80)).not.toBeCloseTo(change(451));
  });
});
