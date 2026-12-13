import { BrushMark } from "@tengubyte/sumi";
import { useState, type JSX } from "react";
import { Code, Study, useReplay } from "./parts";

export function MarkStudy(): JSX.Element {
  const [run, replay] = useReplay();
  const [seed, setSeed] = useState(1);
  const shuffle = (): void => {
    setSeed(Math.floor(Math.random() * 900) + 1);
  };
  return (
    <Study
      id="mark"
      kanji="印"
      title="Mark the words"
      what="BrushMark"
      stage={
        <div key={run} className="mark-stage">
          <p className="mark-head">
            Paint the <BrushMark type="circle" seed={seed} delay={0}>word</BrushMark> that <BrushMark seed={seed + 1} delay={0.42}>matters</BrushMark>
          </p>
          <p>
            Swipe <BrushMark type="highlight" seed={seed + 2} delay={0.7}>a dry stroke</BrushMark> behind a phrase,{" "}
            <BrushMark type="strike" seed={seed + 3} delay={1}>cross out</BrushMark> the old price and draw a{" "}
            <BrushMark type="box" seed={seed + 4} delay={1.25}>box</BrushMark> round the new one.
          </p>
        </div>
      }
    >
      <p>
        Five gestures mark the text. The underline sags and tapers out, the ensō round a
        word runs past where it began, the highlight is a dry swipe behind the text, and the box is drawn in the
        stroke order of 口.
      </p>
      <p>
        The words stay plain text. Each mark follows the size of its word as the font or layout changes.
        Change the seed to vary the brush angle. Keep each mark on one line.
      </p>
      <div className="controls">
        <button type="button" className="primary" onClick={replay}>
          Replay
        </button>
        <button type="button" onClick={shuffle}>
          New hand
        </button>
      </div>
      <Code>{`Paint the <BrushMark type="circle">word</BrushMark>
that <BrushMark delay={0.42}>matters</BrushMark>`}</Code>
    </Study>
  );
}
