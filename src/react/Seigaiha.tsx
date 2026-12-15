"use client";

import { useEffect, useRef, type CSSProperties, type JSX } from "react";
import { paintSeigaiha, type SeigaihaOptions } from "../core/seigaiha.js";

export interface SeigaihaProps extends SeigaihaOptions {
  readonly className?: string | undefined;
  readonly style?: CSSProperties | undefined;
}

export function Seigaiha({ interactive, pattern, color, deep, paper, columns, duration, delay, className, style }: SeigaihaProps): JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!canvas.current) return;
    return paintSeigaiha(canvas.current, { interactive, pattern, color, deep, paper, columns, duration, delay });
  }, [interactive, pattern, color, deep, paper, columns, duration, delay]);
  return <canvas ref={canvas} aria-hidden="true" className={className} style={{ pointerEvents: interactive && pattern !== "fans" ? "auto" : "none", touchAction: "pan-y pinch-zoom", ...style }} />;
}
