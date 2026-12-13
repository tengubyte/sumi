import { Kaen, type FireLook, type KaenProps } from "@tengubyte/sumi";
import { useState, type JSX } from "react";
import { Choice, Code, Study, useReplay } from "./parts";

type Fuel = "edge" | "炎" | "tengu";

const TENGU = "A crow tengu seated on a rock";

const FUEL: Readonly<Record<Fuel, { readonly props: KaenProps; readonly code: string }>> = {
  edge: { props: {}, code: "" },
  炎: { props: { text: "炎", label: "Flame", font: '"Yuji Syuku"', weight: 400 }, code: `\n  text="炎"\n  label="Flame"\n  font='"Yuji Syuku"'\n  weight={400}` },
  tengu: { props: { src: "/art/tengu.webp", label: TENGU }, code: `\n  src="/tengu.webp"\n  label="${TENGU}"` },
};

export function FireStudy({ dark }: { readonly dark: boolean }): JSX.Element {
  const [run, replay] = useReplay();
  const [look, setLook] = useState<FireLook>(dark ? "night" : "shu");
  const [fuel, setFuel] = useState<Fuel>("edge");
  const fire = <Kaen key={`${look} ${fuel} ${String(run)}`} {...FUEL[fuel].props} look={look} style={{ display: "block", width: "100%", aspectRatio: "4 / 3" }} />;
  return (
    <Study
      id="fire"
      kanji="炎"
      title="Set it alight"
      what="Kaen"
      stage={<div className={look === "night" ? "night" : "paper"}>{fire}</div>}
    >
      <p>
        Three layers of flame rise together. The pale cores burn low while taller red tongues curl in the
        wind. Small eddies split the tips and leave gaps where the darker flames show through.
      </p>
      <p>
        It burns along the bottom edge, round a character, or round the outline of a picture with a transparent
        background, and climbs above it. The fire paints its own colours, so pick the look for the page. It runs
        only while it is on screen; with reduced motion it holds one frame.
      </p>
      <div className="controls">
        <Choice label="Look" options={[["shu", "Shu"], ["sumi", "Ink"], ["night", "Dark page"]]} value={look} onChange={setLook} />
        <Choice label="Fuel" options={[["edge", "Edge"], ["炎", "炎"], ["tengu", "Tengu"]]} value={fuel} onChange={setFuel} />
        <button type="button" className="primary" onClick={replay}>
          Replay
        </button>
      </div>
      <Code>{`<Kaen${FUEL[fuel].code}${look === "shu" ? "" : `\n  look="${look}"`}
  style={{ width: "100%", aspectRatio: "4 / 3" }}
/>`}</Code>
    </Study>
  );
}
