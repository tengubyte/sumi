import { woodcut } from "./waveCuts";
import { disturb } from "./waveTouch";
import { lipMotion } from "./foam";
import { swell } from "./breakers";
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
  it("advances each crest through a wavelength without reversing or pausing", () => {
    for (let row = 0; row < 6; row++) {
      const start = swell(0, row);
      let previous = start.centre;
      let distance = 0;
      for (let frame = 1; frame <= 240; frame++) {
        const { centre, period } = swell(frame / 240, row);
        const step = (centre - previous + period) % period;
        expect(step).toBeGreaterThan(1);
        expect(step).toBeLessThan(6);
        distance += step;
        previous = centre;
      }
      expect(distance).toBeCloseTo(start.period);
      expect(previous).toBeCloseTo(start.centre);
      const end = lipMotion(swell(1, row).phase);
      const first = lipMotion(start.phase);
      for (const key of ["lift", "reach", "fold", "wash"] as const) expect(end[key]).toBeCloseTo(first[key]);
    }
  });

  it("extends the lip after the peak and releases foam after the curl", () => {
    const rise = lipMotion(0);
    const pitch = lipMotion(0.78);
    const curl = lipMotion(1.38);
    const splash = lipMotion(2.36);
    expect(rise.lift).toBeGreaterThan(pitch.lift);
    expect(pitch.reach).toBeGreaterThan(rise.reach);
    expect(curl.fold).toBeGreaterThan(pitch.fold);
    expect(splash.wash).toBeGreaterThan(curl.wash);
  });
});

describe("water interaction", () => {
  const centre = { x: 300, y: 170 };
  const hit = { ...centre, push: 1, start: 5 };

  it("pulls the water in the drag direction and releases it", () => {
    expect(disturb(centre, [hit], 5.08).x).toBeGreaterThan(centre.x);
    expect(disturb(centre, [{ ...hit, push: -1 }], 5.08).x).toBeLessThan(centre.x);
    expect(disturb(centre, [hit], 7)).toEqual(centre);
  });

  it("moves the front away from the tap before it fades", () => {
    const near = { ...centre, x: centre.x + 124 };
    const far = { ...centre, x: centre.x + 430 };
    expect(disturb(near, [hit], 5.5).y).toBeLessThan(near.y);
    expect(disturb(far, [hit], 5.5)).toEqual(far);
    expect(disturb(near, [], 5.5)).toEqual(near);
  });
});

describe("wave artwork", () => {
  it("uses complete cubic segments for every ink layer", () => {
    const inks = { deep: "#173766", color: "#639ada", paper: "#fffdf8", light: "#abc", mist: "#def", shade: "#456" };
    for (let row = 0; row < 6; row++) {
      const colors = new Set<string>();
      woodcut((ink, line, ...points) => {
        colors.add(ink);
        expect(line).toBeGreaterThanOrEqual(0);
        expect(points.length).toBeGreaterThanOrEqual(8);
        expect((points.length - 2) % 6).toBe(0);
        expect(points.every(Number.isFinite)).toBe(true);
      }, inks, row);
      expect(colors).toEqual(new Set(Object.values(inks)));
    }
  });
});
