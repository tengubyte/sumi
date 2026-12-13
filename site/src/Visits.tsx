import { HakeCut, Kasumi, Kintsugi, Komorebi } from "@tengubyte/sumi";
import { useState, type JSX } from "react";
import { ShowcaseBar } from "./Showcase";
import { MORI, TSUGI } from "./showcases";
import "./visits.css";

const WALKS = [
  { name: "Moss path", time: 20, text: "Follow the stepping stones from the north gate. Look for islands of moss around the exposed roots of the oldest maple." },
  { name: "Pine grove", time: 35, text: "Take the uphill fork just before the stone steps. The path winds between tall pines before returning to the gate." },
  { name: "Tea pavilion", time: 50, text: "Climb the stone stairs to the pavilion. Leave time to sit on the veranda and watch the light move across the garden." },
] as const;

export function Mori(): JSX.Element {
  const [walk, setWalk] = useState<(typeof WALKS)[number]>(WALKS[0]);
  const [arrival, setArrival] = useState("09:00");
  const [hours = 0, minutes = 0] = arrival.split(":").map(Number);
  const finish = hours * 60 + minutes + walk.time;
  const end = [Math.floor(finish / 60), finish % 60].map((part): string => String(part).padStart(2, "0")).join(":");
  return (
    <div className="mori visit">
      <ShowcaseBar project={MORI} />
      <main>
        <div className="garden">
          <Komorebi className="sunflecks" paper="#101908" speed={0.75} />
          <header>
            <strong><span lang="ja">木</span> Mori</strong>
            <nav><a href="#walks">Garden walks</a><a href="#hours">Visit</a></nav>
          </header>
          <div className="garden-title">
            <h1 tabIndex={-1}>Mori Garden</h1>
            <p>Walk beneath the maples in the foothills of Kyoto.</p>
            <a href="#walks">Choose a walk ↓</a>
          </div>
        </div>
        <section id="walks">
          <div>
            <h2>Three ways through</h2>
            <div role="group" aria-label="Walking route">
              {WALKS.map((item) => (
                <button type="button" key={item.name} aria-pressed={walk === item} onClick={(): void => { setWalk(item); }}>
                  {item.name}<span>{item.time} min</span>
                </button>
              ))}
            </div>
            <p aria-live="polite">{walk.text}</p>
          </div>
          <HakeCut key={walk.name} src="/art/mori.webp" width={1536} height={1024} alt="The garden path up to the pavilion"
            angle={-7} offset={0.32} seed={walk.time} />
        </section>
        <section id="hours">
          <h2>Plan a visit</h2>
          <p>Open daily from 09:00 to 17:00. Last entry at 16:00.</p>
          <label>Arrive at <select value={arrival} onChange={(e): void => { setArrival(e.currentTarget.value); }}>
            {["09:00", "10:30", "12:00", "13:30", "15:00", "16:00"].map((slot) => <option key={slot}>{slot}</option>)}
          </select></label>
          <output>{walk.name} · {arrival} – {end}</output>
          <a href="#walks">Change walk ↑</a>
        </section>
      </main>
    </div>
  );
}

const CLASSES = [
  { name: "Lacquer study", day: "Saturday", hour: "10:00", price: 6500 },
  { name: "Gold finishing", day: "Sunday", hour: "14:00", price: 9500 },
] as const;

function Workshops(): JSX.Element {
  const [session, setSession] = useState<(typeof CLASSES)[number]>(CLASSES[0]);
  const [guests, setGuests] = useState(1);
  const [done, setDone] = useState(false);
  return (
    <section id="workshops">
      <Kasumi seed={5} style={{ width: "min(100%, 380px)", height: 90 }} />
      <h2>At the studio</h2>
      <p>Two hours at the workbench in Kyoto. Materials included.</p>
      {done ? (
        <div role="status">
          <h3>{session.name} · {session.day} at {session.hour}</h3>
          <p>{guests} × ¥{session.price.toLocaleString("en-US")} · Demo only. No seats were booked.</p>
          <button type="button" onClick={(): void => { setDone(false); }}>Change selection</button>
        </div>
      ) : (
        <form onSubmit={(event): void => { event.preventDefault(); setDone(true); }}>
          {CLASSES.map((item) => (
            <label key={item.name}>
              <input type="radio" name="session" checked={session === item} onChange={(): void => { setSession(item); }} />
              {item.name} · {item.day} {item.hour}
            </label>
          ))}
          <label>Guests <select value={guests} onChange={(event): void => { setGuests(Number(event.currentTarget.value)); }}>
            {[1, 2, 3, 4].map((count) => <option key={count}>{count}</option>)}
          </select></label>
          <button type="submit">Preview booking · ¥{(guests * session.price).toLocaleString("en-US")}</button>
        </form>
      )}
    </section>
  );
}

export function Tsugi(): JSX.Element {
  const [mended, setMended] = useState(true);
  return (
    <div className="tsugi visit">
      <ShowcaseBar project={TSUGI} />
      <main>
        <header>
          <strong><span lang="ja">継</span> Tsugi</strong>
          <nav><a href="#repair">Restoration</a><a href="#workshops">Workshops</a></nav>
        </header>
        <section id="repair">
          <div>
            <h1 tabIndex={-1}>The art of<br />kintsugi</h1>
            <p>A chawan returns to the tea table. Gold follows the line where the bowl once broke.</p>
            <a href="#workshops">Join a workshop ↓</a>
          </div>
          <figure>
            <div className="chawan">
              <img src="/art/chawan.webp" width={1122} height={1402} alt="Tea bowl with a speckled glaze" />
              {mended && <Kintsugi className="seam" src="/art/chawan.webp" width={1122} height={1402}
                impact={[0.51, 0.54]} seed={7} alt="" duration={2.6} />}
            </div>
            <figcaption>
              <button type="button" aria-pressed={!mended} onClick={(): void => { setMended(false); }}>Original</button>
              <button type="button" aria-pressed={mended} onClick={(): void => { setMended(true); }}>Gold repair</button>
            </figcaption>
          </figure>
        </section>
        <Workshops />
      </main>
    </div>
  );
}
