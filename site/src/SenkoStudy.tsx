import { SenkoHanabi } from "@tengubyte/sumi";
import { useEffect, useState, type JSX } from "react";
import { Choice, Code, Study, useReplay } from "./parts";

type Mode = "load" | "alone";

/** Keyed by the run, so each run starts from nothing. A made-up load climbs in uneven steps and stalls now and then, over about six seconds. */
function Sparkler({ load }: { readonly load: boolean }): JSX.Element {
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!load || done) return;
    const timer = setInterval(() => {
      setProgress((p) => Math.min(p + (Math.random() < 0.15 ? 0 : Math.random() * 0.035), 1));
    }, 100);
    return () => {
      clearInterval(timer);
    };
  }, [load, done]);
  return (
    <div className="night senko-stage">
      <SenkoHanabi progress={load ? progress : undefined} label="Loading" onDone={() => { setDone(true); }} style={{ width: "100%", maxWidth: 320, aspectRatio: "1", margin: "0 auto" }} />
      <p>{done ? "Loaded." : load ? `Loading ${String(Math.round(progress * 100))}%` : "Burning down by itself"}</p>
    </div>
  );
}

export function SenkoStudy(): JSX.Element {
  const [run, replay] = useReplay();
  const [mode, setMode] = useState<Mode>("load");
  return (
    <Study
      id="senko"
      kanji="線"
      title="Light a sparkler loader"
      what="SenkoHanabi"
      stage={<Sparkler key={`${mode} ${String(run)}`} load={mode === "load"} />}
    >
      <p>
        Senko hanabi (線香花火) is the small hand-held sparkler of Japanese summers, and it burns in named stages.
        The molten bead swells, a few strong sparks pop, then sparks fork again and again like pine needles, long
        thin ones droop like willow, and single sparks drop off as the bead dims.
      </p>
      <p>
        Each spark is a molten droplet that bursts as a gas bubble grows inside it, so its path forks into finer
        ones. Here the load's progress runs the stages; at 100% the bead drops and onDone is called.
      </p>
      <div className="controls">
        <Choice label="Mode" options={[["load", "Follow a load"], ["alone", "Burn alone"]]} value={mode} onChange={setMode} />
        <button type="button" className="primary" onClick={replay}>
          Light again
        </button>
      </div>
      <Code>{mode === "load"
        ? `<SenkoHanabi
  progress={loaded}
  label="Loading"
  onDone={() => setReady(true)}
  style={{ width: 240, aspectRatio: "1" }}
/>`
        : `<SenkoHanabi duration={8} style={{ width: 240, aspectRatio: "1" }} />`}</Code>
    </Study>
  );
}
