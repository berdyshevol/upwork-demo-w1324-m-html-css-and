"use client";

import { useEffect, useState, type FormEvent } from "react";
import LifeCircle from "./LifeCircle";
import Findings from "./Findings";
import {
  DEFAULT_AGE, LIFE, MAX_EVENTS, MIN_AGE, PALETTE, SPEEDS,
  ageFromBirthDate, birthDateForAge, clampAge, localIso, parseState, serializeState,
  type LifeEvent, type Speed,
} from "@/lib/state";

const speedLabel = (s: number) => (s === 0.25 ? "¼×" : `${s}×`);

export default function RelativityClock() {
  const [loaded, setLoaded] = useState(false);
  const [age, setAge] = useState(DEFAULT_AGE);
  const [born, setBorn] = useState(() => "");
  const [bornInput, setBornInput] = useState("");
  const [birthError, setBirthError] = useState("");
  const [events, setEvents] = useState<LifeEvent[]>([]);
  const [speed, setSpeed] = useState<Speed>(1);

  const [evName, setEvName] = useState("");
  const [evAge, setEvAge] = useState("18");
  const [evError, setEvError] = useState("");
  const [copied, setCopied] = useState(false);

  // Restore from URL on load (state lives in the URL, never on the server).
  useEffect(() => {
    const s = parseState(window.location.search);
    setAge(s.age);
    const b = s.born || birthDateForAge(s.age);
    setBorn(s.born);
    setBornInput(b);
    setEvents(s.events);
    setSpeed(s.speed);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const qs = serializeState({ age, born, events, speed });
    window.history.replaceState(null, "", `${window.location.pathname}?${qs}`);
  }, [loaded, age, born, events, speed]);

  function onSlider(v: number) {
    const a = clampAge(v);
    setAge(a);
    setBorn("");
    setBornInput(birthDateForAge(a));
    setBirthError("");
  }

  function onBirthDate(v: string) {
    setBornInput(v);
    if (!v) return;
    const a = ageFromBirthDate(v);
    if (a === null) {
      setBirthError("That date is in the future or not a real date.");
      return;
    }
    if (a < MIN_AGE || a > LIFE) {
      setBirthError(`Pick a birth date between ${MIN_AGE} and ${LIFE} years ago.`);
      return;
    }
    setBirthError("");
    setAge(a);
    setBorn(v);
  }

  function addEvent(e: FormEvent) {
    e.preventDefault();
    const label = evName.trim().slice(0, 40);
    const a = Number(evAge);
    if (!label) return setEvError("Give the event a name.");
    if (evAge === "" || !Number.isFinite(a) || a < 0 || a > LIFE - 1) return setEvError(`Age must be between 0 and ${LIFE - 1}.`);
    if (events.length >= MAX_EVENTS) return setEvError(`Up to ${MAX_EVENTS} events fit in a shareable link.`);
    setEvError("");
    setEvents((prev) => [...prev, { label, age: Math.round(a), color: PALETTE[prev.length % PALETTE.length] }]);
    setEvName("");
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable: the URL bar still holds the link */
    }
  }

  const sorted = events.map((e, i) => ({ e, i })).sort((x, y) => x.e.age - y.e.age);

  return (
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 px-4 py-6 lg:flex-row lg:items-start lg:gap-10 lg:py-10">
      <section className="flex flex-1 flex-col items-center gap-3">
        <header className="w-full text-center lg:text-left">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl">Relativity Clock</h1>
          <p className="mt-1 text-sm text-slate-400">
            Each lap of the hand is one year, as it feels at your age. The older the life behind it, the slower the hand moves.
          </p>
        </header>
        <LifeCircle age={age} events={events} speed={speed} />
      </section>

      <aside className="flex w-full flex-col gap-5 lg:w-[380px]">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-baseline justify-between">
            <label htmlFor="age" className="text-sm font-medium text-slate-300">Your age</label>
            <span className="text-2xl font-semibold text-slate-50"><span data-testid="age-readout">{age}</span> <span className="text-sm text-slate-400">years</span></span>
          </div>
          <input
            id="age"
            aria-label="Age slider"
            type="range"
            min={MIN_AGE}
            max={LIFE}
            step={1}
            value={age}
            onChange={(e) => onSlider(Number(e.target.value))}
            className="mt-3 w-full accent-orange-400"
          />
          <div className="mt-4 flex items-center justify-between gap-3">
            <label htmlFor="born" className="text-sm text-slate-300">or birth date</label>
            <input
              id="born"
              aria-label="Birth date"
              type="date"
              value={bornInput}
              max={localIso(new Date())}
              onChange={(e) => onBirthDate(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 [color-scheme:dark]"
            />
          </div>
          {birthError && <p data-testid="birth-error" className="mt-2 text-sm text-rose-400">{birthError}</p>}

          <div className="mt-5">
            <span className="text-sm text-slate-300">Time speed</span>
            <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Time speed">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={speed === s}
                  onClick={() => setSpeed(s)}
                  className={`rounded-lg border px-3 py-1.5 text-sm transition ${speed === s ? "border-orange-400 bg-orange-400/15 text-orange-200" : "border-slate-700 text-slate-300 hover:border-slate-500"}`}
                >
                  {speedLabel(s)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <form onSubmit={addEvent} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5" noValidate>
          <h2 className="text-sm font-medium text-slate-300">Add a life event</h2>
          <div className="mt-3 flex gap-2">
            <input
              aria-label="Event name"
              placeholder="e.g. Started college"
              value={evName}
              maxLength={40}
              onChange={(e) => setEvName(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder:text-slate-600"
            />
            <input
              aria-label="Event age"
              type="number"
              min={0}
              max={LIFE - 1}
              value={evAge}
              onChange={(e) => setEvAge(e.target.value)}
              className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100"
            />
          </div>
          <button type="submit" className="mt-3 w-full rounded-lg bg-orange-400 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-orange-300">
            Add event
          </button>
          {evError && <p data-testid="event-error" className="mt-2 text-sm text-rose-400">{evError}</p>}
          <ul data-testid="event-list" className="mt-4 flex flex-col gap-1.5">
            {sorted.map(({ e, i }) => (
              <li key={`${e.label}-${i}`} className="flex items-center gap-2 text-sm text-slate-300">
                <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: e.color }} />
                <span className="flex-1 truncate">{e.label}</span>
                <span className="text-slate-500">age {e.age}</span>
                <button
                  type="button"
                  aria-label={`Remove ${e.label}`}
                  onClick={() => setEvents((prev) => prev.filter((_, j) => j !== i))}
                  className="px-1 text-slate-500 hover:text-rose-400"
                >
                  ×
                </button>
              </li>
            ))}
            {events.length === 0 && <li className="text-sm text-slate-500">No events yet — they appear as colored wedges on the circle.</li>}
          </ul>
        </form>

        <Findings />

        <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
          <span>Your clock lives in this page&apos;s link — nothing is stored on a server.</span>
          <button type="button" onClick={copyLink} className="shrink-0 rounded-lg border border-slate-700 px-3 py-1.5 text-slate-300 hover:border-slate-500">
            {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      </aside>
    </main>
  );
}
