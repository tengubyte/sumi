import { Suminagashi, type MarblePattern } from "@tengubyte/sumi";
import { useState, type JSX } from "react";
import { Choice, Code, Study, useReplay } from "./parts";

const PATTERNS: readonly (readonly [MarblePattern, string])[] = [
  ["flow", "Flow"],
  ["rings", "Rings"],
  ["comb", "Comb"],
];

export function FloatStudy(): JSX.Element {
  const [run, replay] = useReplay();
  const [pattern, setPattern] = useState<MarblePattern>("flow");
  return (
    <Study
      id="float"
      kanji="流"
      title="Float ink on water"
      what="Suminagashi"
      stage={
        <Suminagashi
          key={run}
          pattern={pattern}
          color="#123866"
          accent="#16859a"
          style={{ display: "block", width: "100%", aspectRatio: "4 / 3", background: "#f4ecd8" }}
        />
      }
    >
      <p>
        In suminagashi, one brush touches the water with ink, the other with a clear wetting agent.
        Each touch opens a ring. A breath bends the rings before paper lifts the print.
      </p>
      <p>
        Flow turns the ink in two opposing currents. Rings keeps a single centre.
        Comb draws seven alternating strokes through the wet bands.
      </p>
      <div className="controls">
        <Choice label="Pattern" options={PATTERNS} value={pattern} onChange={setPattern} />
        <button type="button" className="primary" onClick={replay}>
          Replay
        </button>
      </div>
      <Code>{`<Suminagashi
  pattern="${pattern}"
  color="#123866"
  accent="#16859a"
  style={{ background: "#f4ecd8", width: 480, aspectRatio: "4 / 3" }}
/>`}</Code>
    </Study>
  );
}
