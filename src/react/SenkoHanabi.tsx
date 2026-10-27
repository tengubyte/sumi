"use client";

import { useEffect, useRef, type CSSProperties, type JSX } from "react";
import { lightSenko, type SenkoHandle, type SenkoOptions } from "../core/senko.js";

export interface SenkoHanabiProps extends SenkoOptions {
  /** What is loading, for screen readers. Without it the canvas is hidden from assistive technology. */
  readonly label?: string | undefined;
  /** Size the canvas here, about square, on a dark page. */
  readonly className?: string | undefined;
  readonly style?: CSSProperties | undefined;
}

/**
 * A senko hanabi sparkler as a loader. `progress`, 0 to 1, runs its stages and changes without relighting
 * it; at 1 the bead drops and `onDone` is called. Without `progress` it burns down by itself.
 */
export function SenkoHanabi(props: SenkoHanabiProps): JSX.Element {
  const { label, className, style, progress, duration, onDone, seed, delay } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const handle = useRef<SenkoHandle | null>(null);
  // Read when they are needed, so a new function or a new value each render does not relight the sparkler.
  const done = useRef(onDone);
  const latest = useRef(progress);
  const alone = progress === undefined;
  const run = [alone, duration, seed, delay].map(String).join(" ");

  // Declared first, so it runs before the effect below reads them.
  useEffect(() => {
    done.current = onDone;
    latest.current = progress;
  });

  useEffect(() => {
    if (!canvas.current) return;
    const lit = lightSenko(canvas.current, { progress: alone ? undefined : latest.current, duration, seed, delay, onDone: () => done.current?.() });
    handle.current = lit;
    return () => {
      lit.stop();
      handle.current = null;
    };
  }, [alone, duration, seed, delay]);

  useEffect(() => {
    if (progress !== undefined) handle.current?.progress(progress);
  }, [progress]);

  const a11y =
    label === undefined
      ? { "aria-hidden": true }
      : { role: "progressbar", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": progress === undefined ? undefined : Math.round(progress * 100) };
  // A new canvas per run: a canvas whose WebGL context was released cannot get another.
  return <canvas key={run} ref={canvas} {...a11y} className={className} style={{ display: "block", ...style }} />;
}
