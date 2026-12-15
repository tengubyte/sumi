import { Seigaiha } from "@tengubyte/sumi";
import { useState, type JSX } from "react";
import { Choice, Code, Study, useReplay } from "./parts";

const INKS = {
  sea: { color: "#328693", deep: "#102d5b" },
  night: { color: "#3e5579", deep: "#101a2b" },
  rust: { color: "#d45a36", deep: "#741e25" },
} as const;

export function SeigaihaStudy(): JSX.Element {
  const [run, replay] = useReplay();
  const [ink, setInk] = useState<keyof typeof INKS>("sea");
  const [spacing, setSpacing] = useState<"wide" | "fine">("wide");
  const columns = spacing === "wide" ? 5 : 9;
  const palette = INKS[ink];
  return (
    <Study
      id="seigaiha"
      kanji="波"
      title="Print a sea of waves"
      what="Seigaiha"
      stage={<Seigaiha key={run} {...palette} columns={columns} style={{ display: "block", width: "100%", aspectRatio: "4 / 3" }} />}
    >
      <p>
        Seigaiha (青海波) is a Japanese pattern of overlapping waves. Follow one crest from left to right.
        Four arcs rise together, then the next row slips halfway across and covers their feet.
      </p>
      <p>Switch to Fine for smaller waves. The ink deepens towards the foreground as the print fills the paper.</p>
      <div className="controls">
        <Choice label="Ink" options={[["sea", "Sea"], ["night", "Night"], ["rust", "Rust"]]} value={ink} onChange={setInk} />
        <Choice label="Spacing" options={[["wide", "Wide"], ["fine", "Fine"]]} value={spacing} onChange={setSpacing} />
        <button className="primary" type="button" onClick={replay}>Replay</button>
      </div>
      <Code>{`<Seigaiha
  color="${palette.color}"
  deep="${palette.deep}"
  columns={${String(columns)}}
  style={{ width: 480, aspectRatio: "4 / 3" }}
/>`}</Code>
    </Study>
  );
}
