import { Nijimi } from "@tengubyte/sumi";
import { useState, type JSX } from "react";
import { inkFor } from "./BrushStudy";
import { Code, Range, Study } from "./parts";

export function NijimiStudy({ dark }: { readonly dark: boolean }): JSX.Element {
  const [page, setPage] = useState(false);
  const [size, setSize] = useState(1);
  return (
    <Study
      id="nijimi"
      kanji="滲"
      title="Bleed ink after the pointer"
      what="Nijimi"
      stage={
        <Nijimi page={page} size={size} color={inkFor(dark)} className="screen">
          <h3>{page ? "The whole page now" : "Move the pointer here"}</h3>
          <p>Go slowly for a wet line, fast for a dry one, and rest to pool the ink.</p>
        </Nijimi>
      }
    >
      <p>
        Nijimi (滲み) is ink bleeding into paper. The pointer drags a wet brush: a slow stroke lays a wide, wet
        line, a fast one runs dry and breaks into hair streaks, and a pause pools a dot. Water wicks out past the
        black into the fibres in ragged fingers and leaves a darker tide line where it stops.
      </p>
      <p>The ink dries a little lighter, then fades, the oldest first. Nothing draws while no ink shows.</p>
      <div className="controls">
        <Range label="Size" value={size} min={0.5} max={2} step={0.25} onChange={setSize} />
        <label>
          <input type="checkbox" checked={page} onChange={(e) => { setPage(e.target.checked); }} />
          Whole page
        </label>
      </div>
      <Code>{page
        ? `<Nijimi page${size === 1 ? "" : ` size={${String(size)}}`} />`
        : `<Nijimi${size === 1 ? "" : ` size={${String(size)}}`} style={{ aspectRatio: "16 / 9" }}>
  <h2>Move the pointer here</h2>
</Nijimi>`}</Code>
    </Study>
  );
}
