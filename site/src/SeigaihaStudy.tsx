import { Seigaiha } from "@tengubyte/sumi";
import { useState, type JSX } from "react";
import { Choice, Code, Study, useReplay } from "./parts";

const INKS = {
  sea: { color: "#2687ae", deep: "#0e365b" },
  night: { color: "#3e5579", deep: "#101a2b" },
  rust: { color: "#d45a36", deep: "#741e25" },
} as const;

export function SeigaihaStudy(): JSX.Element {
  const [run, replay] = useReplay();
  const [ink, setInk] = useState<keyof typeof INKS>("sea");
  const [pattern, setPattern] = useState<"breakers" | "fans">("breakers");
  const palette = INKS[ink];
  return (
    <Study
      id="seigaiha"
      kanji="波"
      title="Follow the tide"
      what="Seigaiha"
      stage={<Seigaiha interactive key={run} {...palette} pattern={pattern} style={{ display: "block", width: "100%", aspectRatio: "4 / 3" }} />}
    >
      <p>
        Drag across the water to pull the crests sideways, or tap to send a ripple through the lines.
        Watch the foam split into smaller curls as the wave tips forward.
      </p>
      <p>Choose Fans for the traditional seigaiha (青海波) pattern of overlapping arcs.</p>
      <div className="controls">
        <Choice label="Ink" options={[["sea", "Sea"], ["night", "Night"], ["rust", "Rust"]]} value={ink} onChange={setInk} />
        <Choice label="Pattern" options={[["breakers", "Breakers"], ["fans", "Fans"]]} value={pattern} onChange={setPattern} />
        <button className="primary" type="button" onClick={replay}>Replay</button>
      </div>
      <Code>{`<Seigaiha${pattern === "breakers" ? "\n  interactive" : ""}
  color="${palette.color}"
  deep="${palette.deep}"
  pattern="${pattern}"
  style={{ width: 480, aspectRatio: "4 / 3" }}
/>`}</Code>
    </Study>
  );
}
