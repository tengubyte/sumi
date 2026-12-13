import { BrushMark, Hanko, InkDrop, SenkoHanabi } from "@tengubyte/sumi";
import { useState, type JSX } from "react";
import { ShowcaseBar } from "./Showcase";
import { KASANE, YOIN } from "./showcases";
import "./editions.css";

const pigments = { Vermilion: "#db220c", Indigo: "#214989", Moss: "#617338" } as const;
const sizes = { "24 × 24 cm": "6,000", "36 × 36 cm": "9,000", "60 × 60 cm": "15,000" } as const;
const names = <T extends object,>(items: T): (keyof T)[] => Object.keys(items) as (keyof T)[];

export function Kasane(): JSX.Element {
  const [ink, tint] = useState<keyof typeof pigments>("Vermilion");
  const [size, resize] = useState<keyof typeof sizes>("36 × 36 cm");
  const [run, replay] = useState(0);
  const [sealed, seal] = useState(false);
  return (
    <div className="kasane">
      <ShowcaseBar project={KASANE} />
      <main>
        <header><strong>Kasane</strong><a href="#edition">Print details ↓</a></header>
        <section className="koi">
          <div className="proof">
            <img src="/art/kasane.webp" alt="Two ink-painted koi circling one another" />
            <InkDrop key={ink + String(run)} color={pigments[ink]} view="top" kind="tarashikomi"
              drops={[[0.42, 0.34], [0.64, 0.62, 0.45]]} />
            <Hanko text="墨" font='"Yuji Syuku"' weight={400} className="print-seal" />
          </div>
          <div>
            <small>Pond studies  /  01</small>
            <h1 tabIndex={-1}>Two koi</h1>
            <p>Black ink on mulberry paper. Choose a pigment and watch it drift into the wet wash.</p>
            <div className="pigments">
              {names(pigments).map((name) => <button key={name} aria-label={name} aria-pressed={name === ink}
                style={{ background: pigments[name] }} onClick={(): void => { tint(name); seal(false); }} />)}
              <span>{ink}</span>
            </div>
            <button className="wash" onClick={(): void => { replay(run + 1); }}>Replay wash ↻</button>
          </div>
        </section>
        <section id="edition">
          <small>Kasane print studio  /  Kyoto</small>
          <h2>Choose the paper size</h2>
          {names(sizes).map((name) => <button key={name} aria-pressed={size === name}
            onClick={(): void => { resize(name); seal(false); }}>{name}</button>)}
          <p>Two koi · {ink} · {size} · ¥{sizes[size]}</p>
          <button onClick={(): void => { seal(!sealed); }}>{sealed ? "Edit selection" : "Preview print slip"}</button>
          {sealed && <p role="status"><Hanko text="墨" font='"Yuji Syuku"' weight={400} />
            Kasane 01 / {ink} on {size} washi. Sample only, no order placed.</p>}
        </section>
      </main>
    </div>
  );
}

const phases = { Peony: 0.25, Pine: 0.52, Willow: 0.8 } as const;
const events = [
  ["17:30", "Taiko at the west gate"], ["18:40", "Lantern float at the pier"],
  ["19:30", "Sparklers on the sandbank"], ["20:15", "Bon dance under the willows"],
] as const;

export function Yoin(): JSX.Element {
  const [phase, light] = useState<keyof typeof phases>("Pine");
  const [plan, save] = useState<string[]>([]);
  return (
    <div className="yoin">
      <ShowcaseBar project={YOIN} />
      <main>
        <section className="river">
          <div aria-hidden="true" className="fire-thread">
            <SenkoHanabi key={phase} progress={phases[phase]} style={{ width: "100%", aspectRatio: "1" }} />
          </div>
          <small>Kyoto  /  14 August 2027</small>
          <h1 tabIndex={-1}>Yoin</h1>
          <p>Kamo River Night Festival</p>
          <a href="#programme"><BrushMark color="#ff7844">Plan the evening ↓</BrushMark></a>
          <div className="sparks" role="group" aria-label="Sparkler stage">
            {names(phases).map((name) => <button key={name} aria-pressed={phase === name}
              onClick={(): void => { light(name); }}>{name}</button>)}
          </div>
        </section>
        <section id="programme">
          <small>Free entry  /  West bank</small>
          <h2>Evening programme</h2>
          <p aria-live="polite">{plan.length ? "Your stops · " + plan.join(" / ") : "Add a stop to start a plan for tonight."}</p>
          {events.map(([time, title]) => {
            const added = plan.includes(time);
            return <button key={time} aria-pressed={added}
              onClick={(): void => { save(added ? plan.filter((t) => t !== time) : [...plan, time].sort()); }}>
              <time>{time}</time>{title}<span>{added ? "Remove" : "+ Add"}</span>
            </button>;
          })}
        </section>
      </main>
    </div>
  );
}
