import { InkFlick, type Hex } from "@tengubyte/sumi";
import { useState, type JSX } from "react";
import { inkFor } from "./BrushStudy";
import { Code, Range, Study } from "./parts";

const RED: Hex = "#d8001a";

export function InkFlickStudy({ dark }: { readonly dark: boolean }): JSX.Element {
  const [size, setSize] = useState(1);
  const [red, setRed] = useState(false);
  const color = red ? RED : inkFor(dark);
  return (
    <Study
      id="flick"
      kanji="弾"
      title="Flick ink at a click"
      what="InkFlick and inkFlick"
      stage={
        <InkFlick size={size} color={color} className="screen">
          <h3>Click anywhere in here</h3>
          <p>Move as you click, and the ink flies the way you moved.</p>
        </InkFlick>
      }
    >
      <p>
        A brush flicked at the paper. A short smear lands where it let go, streaks fan out along the throw and end
        in teardrop beads, and the smallest drops land furthest out. The ink holds a moment, dries grey into the
        fibres, then fades.
      </p>
      <p>
        InkFlick throws from wherever its children are clicked or tapped, the way the pointer was moving. inkFlick
        throws from any point you pass it, such as a click event. Both draw on one canvas over the window that
        clicks pass through.
      </p>
      <div className="controls">
        <Range label="Size" value={size} min={0.5} max={2} step={0.25} onChange={setSize} />
        <label>
          <input type="checkbox" checked={red} onChange={(e) => { setRed(e.target.checked); }} />
          Red ink
        </label>
      </div>
      <Code>{`import { InkFlick, inkFlick } from "@tengubyte/sumi";

<InkFlick${size === 1 ? "" : ` size={${String(size)}}`}${red ? ` color="${RED}"` : ""}>
  <button>Order tea</button>
</InkFlick>

// Or from any click handler:
<button onClick={(e) => inkFlick(e)}>Order tea</button>`}</Code>
    </Study>
  );
}
