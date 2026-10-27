import { afterEach, describe, expect, it, vi } from "vitest";
import { komorebiPainter, sunFor } from "./komorebi";
import { addPoint, type TrailPoint } from "./nijimi";
import { lightSenko, senkoPainter } from "./senko";

describe("addPoint", () => {
  it("adds a point once the pointer has moved 10 px, or rested 0.35 s", () => {
    const trail: TrailPoint[] = [[0, 0, 0]];
    expect(addPoint(trail, [4, 3, 0.1], 2)).toHaveLength(1);
    expect(addPoint(trail, [8, 6, 0.1], 2)).toHaveLength(2);
    expect(addPoint(trail, [0, 0, 0.4], 2)).toHaveLength(2);
  });

  it("keeps the newest 64 and drops points older than the ink lasts", () => {
    const long = Array.from({ length: 80 }, (_, i): TrailPoint => [i * 20, 0, i * 0.01]);
    const kept = long.reduce<TrailPoint[]>((trail, point) => addPoint(trail, point, 10), []);
    expect(kept).toHaveLength(64);
    expect(kept[0]?.[0]).toBe(16 * 20);
    expect(addPoint(kept, [0, 500, 5], 2)).toHaveLength(1);
  });
});

describe("sunFor", () => {
  it("turns the sun across the canvas and lowers it down the canvas", () => {
    const [azimuth, high] = sunFor(35, 0.5, 0);
    expect(azimuth).toBeCloseTo((35 * Math.PI) / 180);
    expect(high).toBeCloseTo((83 * Math.PI) / 180);
    expect(sunFor(35, 0.5, 1)[1]).toBeCloseTo((20 * Math.PI) / 180);
    expect(sunFor(35, 1, 0.5)[0]).toBeGreaterThan(azimuth);
  });

  it("keeps a pointer far outside the canvas from spinning the sun round", () => {
    expect(sunFor(0, 40, 9)).toEqual(sunFor(0, 1.5, 1));
  });
});

describe("without WebGL", () => {
  it("returns no painter", () => {
    const noWebGL = { getContext: () => null } as unknown as HTMLCanvasElement;
    expect(komorebiPainter(noWebGL, () => [0, 1])).toBeNull();
    expect(senkoPainter(noWebGL, () => [0.5, -1])).toBeNull();
  });
});

describe("lightSenko", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("calls onDone once, as the bead drops, though the sparkler never drew", () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", {
      setTimeout: (call: () => void, ms: number) => setTimeout(call, ms),
      clearTimeout: (id: number) => {
        clearTimeout(id);
      },
      matchMedia: () => ({ matches: false }),
    });
    vi.stubGlobal("IntersectionObserver", class { observe = vi.fn(); disconnect = vi.fn(); });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    const offScreen = { addEventListener: vi.fn(), removeEventListener: vi.fn() } as unknown as HTMLCanvasElement;
    const onDone = vi.fn();
    const lit = lightSenko(offScreen, { progress: 0.5, onDone });
    lit.progress(1);
    lit.progress(1);
    vi.advanceTimersByTime(599);
    expect(onDone).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onDone).toHaveBeenCalledTimes(1);
    lit.stop();
  });
});
