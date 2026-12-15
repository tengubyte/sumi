import { wavePhase } from "./breakers";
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

describe("breaking waves", () => {
  it("pitches forward after the crest reaches its highest point", () => {
    const crest = wavePhase(0, 0);
    const breaking = wavePhase(0.14, 0);
    expect(breaking.lift).toBeLessThan(crest.lift);
    expect(breaking.pitch).toBeGreaterThan(crest.pitch);
  });

  it("returns each layer to its initial phase after a loop", () => {
    for (const offset of [0, 0.26, 0.82]) {
      const start = wavePhase(0, offset);
      const end = wavePhase(1, offset);
      expect(end.lift).toBeCloseTo(start.lift);
      expect(end.pitch).toBeCloseTo(start.pitch);
    }
  });
});
