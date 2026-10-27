import { Komorebi } from "@tengubyte/sumi";
import { useState, type JSX } from "react";
import { Code, Range, Study } from "./parts";

export function KomorebiStudy(): JSX.Element {
  const [seed, setSeed] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [follow, setFollow] = useState(true);
  const shuffle = (): void => {
    setSeed(Math.floor(Math.random() * 900) + 1);
  };
  return (
    <Study
      id="komorebi"
      kanji="木"
      title="Let the sun through the leaves"
      what="Komorebi"
      stage={<Komorebi seed={seed} speed={speed} follow={follow} style={{ width: "100%", aspectRatio: "16 / 9", borderRadius: 10 }} />}
    >
      <p>
        Komorebi (木漏れ日) is sunlight through leaves. Each gap in the high leaves works as a pinhole, so the light
        it lets through is an image of the sun: every disk from one layer is the same size, and a wider gap only
        makes it brighter. Leaves close to the paper throw light in the ragged shapes of their gaps.
      </p>
      <p>
        Wind sways the gaps and opens and shuts them. Move the pointer across and down the page to turn and lower
        the sun: a low sun stretches the light into ellipses and slides the layers past each other.
      </p>
      <div className="controls">
        <button type="button" className="primary" onClick={shuffle}>
          New seed
        </button>
        <Range label="Wind" value={speed} min={0} max={3} step={0.25} onChange={setSpeed} />
        <label>
          <input type="checkbox" checked={follow} onChange={(e) => { setFollow(e.target.checked); }} />
          Follow the pointer
        </label>
      </div>
      <Code>{`<Komorebi
  seed={${String(seed)}}
  speed={${String(speed)}}${follow ? "" : "\n  follow={false}"}
  style={{ width: "100%", aspectRatio: "16 / 9" }}
/>`}</Code>
    </Study>
  );
}
