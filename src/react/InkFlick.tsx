"use client";

import { useRef, type CSSProperties, type JSX, type ReactNode } from "react";
import { inkFlick, type FlickOptions } from "../core/flick.js";

export interface InkFlickProps extends Omit<FlickOptions, "angle"> {
  /** What a click throws ink from: a button, a card, a whole section. */
  readonly children?: ReactNode;
  readonly className?: string | undefined;
  readonly style?: CSSProperties | undefined;
}

/**
 * Throws a flick of ink wherever its children are clicked or tapped, the way the pointer was moving, or a
 * random way from rest. The ink holds a moment, then fades. It is decoration; the click still goes through.
 */
export function InkFlick(props: InkFlickProps): JSX.Element {
  const { children, className, style, size, color, fadeAfter, seed } = props;
  const last = useRef<readonly [number, number] | null>(null);
  const motion = useRef<readonly [dx: number, dy: number, at: number]>([0, 0, -Infinity]);

  return (
    <div
      className={className}
      style={style}
      onPointerMove={(e) => {
        if (last.current) motion.current = [e.clientX - last.current[0], e.clientY - last.current[1], e.timeStamp];
        last.current = [e.clientX, e.clientY];
      }}
      onPointerDown={(e) => {
        const [dx, dy, at] = motion.current;
        const moving = e.timeStamp - at < 120 && Math.hypot(dx, dy) > 2;
        inkFlick(e, { angle: moving ? (Math.atan2(dy, dx) * 180) / Math.PI : undefined, size, color, fadeAfter, seed });
      }}
    >
      {children}
    </div>
  );
}
