"use client";

import { useEffect, useRef, type CSSProperties, type JSX, type ReactNode } from "react";
import { inkTrail, type TrailOptions } from "../core/nijimi.js";

export interface NijimiProps extends Omit<TrailOptions, "within"> {
  /** Follow the pointer across the whole window instead of this box. Default false. */
  readonly page?: boolean | undefined;
  readonly children?: ReactNode;
  /** Sizes the box the ink follows the pointer in. */
  readonly className?: string | undefined;
  readonly style?: CSSProperties | undefined;
}

/**
 * The pointer drags a wet brush over its box, or over the whole window with `page`: slow strokes pool, fast
 * ones run dry, a grey halo wicks into the paper, and the ink fades. It is decoration over the content.
 */
export function Nijimi(props: NijimiProps): JSX.Element {
  const { page = false, children, className, style, color, size, life, seed } = props;
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!page && !box.current) return;
    return inkTrail({ within: page ? undefined : (box.current ?? undefined), color, size, life, seed });
  }, [page, color, size, life, seed]);

  return (
    <div ref={box} className={className} style={{ position: "relative", ...style }}>
      {children}
    </div>
  );
}
