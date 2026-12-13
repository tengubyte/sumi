import { BrushPaint, Fude, Hanko, Shibori, type FudeHandle, type ShiboriPattern } from "@tengubyte/sumi";
import { useRef, useState, type JSX } from "react";
import boku from "./kanji/058a8.svg?raw";
import ei from "./kanji/06c38.svg?raw";
import { useReplay } from "./parts";
import { ShowcaseBar } from "./Showcase";
import { AIZOME, SHODO } from "./showcases";

interface Swatch {
  readonly pattern: ShiboriPattern;
  readonly dips: number;
  readonly seed: number;
}

const PATTERNS = {
  kanoko: "Tie small points of cloth to leave a field of pale rings.",
  itajime: "Fold the cloth between boards to keep the circles undyed.",
  arashi: "Wrap cloth around a pole for slanting lines of rain.",
} as const;

const INITIAL: Swatch = { pattern: "kanoko", dips: 4, seed: 1 };

export function Aizome(): JSX.Element {
  const [cloth, setCloth] = useState(INITIAL);
  const [book, setBook] = useState<readonly Swatch[]>([]);
  const update = (patch: Partial<Swatch>): void => { setCloth({ ...cloth, ...patch }); };
  const saved = book.some((sample) => sample.pattern === cloth.pattern && sample.seed === cloth.seed && sample.dips === cloth.dips);
  return (
    <div className="indigo">
      <ShowcaseBar project={AIZOME} />
      <main>
        <header><h1 tabIndex={-1}>Aizome</h1><a href="#samples">Swatch book ({book.length}) ↓</a></header>
        <section className="vat" aria-label="Indigo dye studio">
          <div className="textile" role="img" aria-label={`${cloth.pattern} cloth after ${String(cloth.dips)} dips`}>
            <Shibori {...cloth} speed={2.4} />
          </div>
          <div className="dye-controls">
            <span lang="ja">絞</span>
            <h2>Indigo studio</h2>
            <div role="group" aria-label="Resist pattern">
              {(["kanoko", "itajime", "arashi"] as const).map((pattern) => (
                <button type="button" key={pattern} aria-pressed={cloth.pattern === pattern}
                  onClick={(): void => { update({ pattern }); }}>{pattern}</button>
              ))}
            </div>
            <p>{PATTERNS[cloth.pattern]}</p>
            <label>Dips in the vat <output>{cloth.dips}</output>
              <input type="range" min={1} max={6} value={cloth.dips}
                onChange={(e): void => { update({ dips: e.currentTarget.valueAsNumber }); }} />
            </label>
            <button type="button" onClick={(): void => { update({ seed: cloth.seed + 1 }); }}>Retie cloth</button>
            <button className="save" type="button" disabled={saved}
              onClick={(): void => { setBook([cloth, ...book]); }}>{saved ? "Saved" : "Save swatch"}</button>
          </div>
        </section>
        <section id="samples">
          <h2>Swatch book</h2>
          <p>Select a swatch to bring it back to the vat. Samples stay until this page closes.</p>
          <div>
            {book.map((sample, index) => (
              <article key={JSON.stringify(sample)}>
                <button type="button" onClick={(): void => { setCloth(sample); window.scrollTo(0, 0); }}>
                  <Shibori {...sample} speed={5} />{sample.pattern} · {sample.dips}×
                </button>
                <button type="button" onClick={(): void => { setBook(book.filter((_, i) => i !== index)); }}>Remove</button>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

const LESSONS = [
  { text: "永", name: "Eternity", svg: ei, weight: 0.036 },
  { text: "墨", name: "Ink", svg: boku, weight: 0.03 },
] as const;

export function Shodo(): JSX.Element {
  const [lesson, setLesson] = useState<(typeof LESSONS)[number]>(LESSONS[0]);
  const [guide, setGuide] = useState(true);
  const [run, replay] = useReplay();
  const pad = useRef<FudeHandle>(null);
  return (
    <div className="shodo">
      <ShowcaseBar project={SHODO} />
      <main>
        <header>
          <h1 tabIndex={-1}>Shodō</h1>
          <div role="group" aria-label="Lesson">
            {LESSONS.map((item) => (
              <button type="button" key={item.name} aria-pressed={lesson === item}
                onClick={(): void => { setLesson(item); }}>{item.name}</button>
            ))}
          </div>
        </header>
        <div className="practice">
          <section>
            <h2>Watch the brush</h2>
            <div className="sheet master">
              <BrushPaint key={lesson.name + String(run)} svg={lesson.svg} label={lesson.name} weight={lesson.weight} color="#201e18" />
              <Hanko text="墨" font='"Yuji Syuku"' weight={400} className="signed" />
            </div>
            <button type="button" onClick={replay}>Replay strokes</button>
          </section>
          <section>
            <h2>Trace the character</h2>
            <div className="sheet">
              <div className="guide" hidden={!guide}>
                <BrushPaint svg={lesson.svg} label={lesson.text} weight={lesson.weight} color="#a63422" />
              </div>
              <Fude ref={pad} key={lesson.name} label="Draw with a finger, mouse or pen" fadeAfter={0} color="#201e18" />
            </div>
            <button type="button" aria-pressed={guide} onClick={(): void => { setGuide(!guide); }}>Guide</button>
            <button type="button" onClick={(): void => { pad.current?.clear(); }}>Clear paper</button>
          </section>
        </div>
        <p>Strokes from <a href="https://kanjivg.tagaini.net/">KanjiVG</a> by Ulrich Apel,
          rendered with sumi under <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>.</p>
      </main>
    </div>
  );
}
