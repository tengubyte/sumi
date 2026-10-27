"use client";

import { useEffect, useRef, type CSSProperties, type JSX } from "react";
import { castKomorebi, type KomorebiOptions } from "../core/komorebi.js";

export interface KomorebiProps extends KomorebiOptions {
  /** Size the canvas here, and lay content over it. */
  readonly className?: string | undefined;
  readonly style?: CSSProperties | undefined;
}

/** Sunlight through swaying leaves, while it is on screen; the pointer moves the sun. It is decoration. */
export function Komorebi(props: KomorebiProps): JSX.Element {
  const { className, style, sun, follow, paper, seed, speed, delay } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  // Compared by content, so an inline array does not restart the light on every render.
  const sunKey = sun === undefined ? "" : sun.join(" ");
  const run = [sunKey, follow, paper, seed, speed, delay].map(String).join(" ");

  useEffect(() => {
    if (!canvas.current) return;
    const [azimuth = 35, elevation = 55] = sunKey === "" ? [] : sunKey.split(" ").map(Number);
    return castKomorebi(canvas.current, { sun: sunKey === "" ? undefined : [azimuth, elevation], follow, paper, seed, speed, delay });
  }, [sunKey, follow, paper, seed, speed, delay]);

  // A new canvas per run: a canvas whose WebGL context was released cannot get another.
  return <canvas key={run} ref={canvas} aria-hidden="true" className={className} style={{ display: "block", pointerEvents: "none", ...style }} />;
}
