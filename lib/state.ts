export const LIFE = 90;
export const MIN_AGE = 1;
export const DEFAULT_AGE = 30;
export const SPEEDS = [0.25, 1, 4] as const;
export type Speed = (typeof SPEEDS)[number];

export const PALETTE = ["#f97316", "#22d3ee", "#a78bfa", "#f43f5e", "#84cc16", "#facc15", "#38bdf8", "#ec4899"];

export interface LifeEvent {
  label: string;
  age: number;
  color: string;
}

export interface ClockState {
  age: number;
  born: string; // YYYY-MM-DD or ""
  events: LifeEvent[];
  speed: Speed;
}

export const MAX_EVENTS = 24;

export function localIso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function birthDateForAge(age: number, today = new Date()): string {
  const d = new Date(today.getFullYear() - age, today.getMonth(), today.getDate());
  // Feb 29 in a non-leap year rolls to Mar 1; clamp back to Feb 28.
  if (d.getMonth() !== today.getMonth()) d.setDate(0);
  return localIso(d);
}

/** Whole years between a YYYY-MM-DD birth date and today; null if invalid or in the future. */
export function ageFromBirthDate(iso: string, today = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const born = new Date(y, mo - 1, d);
  if (born.getFullYear() !== y || born.getMonth() !== mo - 1 || born.getDate() !== d) return null;
  if (born > today) return null;
  let age = today.getFullYear() - y;
  if (today.getMonth() < mo - 1 || (today.getMonth() === mo - 1 && today.getDate() < d)) age -= 1;
  return age;
}

export function clampAge(n: number): number {
  return Math.min(LIFE, Math.max(MIN_AGE, Math.round(n)));
}

const HEX = /^#[0-9a-f]{6}$/i;

export function parseState(search: string): ClockState {
  const q = new URLSearchParams(search);
  let age = DEFAULT_AGE;
  const rawAge = Number(q.get("age"));
  if (q.get("age") && Number.isFinite(rawAge)) age = clampAge(rawAge);

  let born = "";
  const rawBorn = q.get("born") ?? "";
  const fromBorn = ageFromBirthDate(rawBorn);
  if (fromBorn !== null && fromBorn >= MIN_AGE && fromBorn <= LIFE) {
    born = rawBorn;
    age = fromBorn;
  }

  let events: LifeEvent[] = [];
  try {
    const parsed: unknown = JSON.parse(q.get("ev") ?? "[]");
    if (Array.isArray(parsed)) {
      events = parsed
        .filter((e): e is [string, number, string] =>
          Array.isArray(e) && typeof e[0] === "string" && typeof e[1] === "number" && typeof e[2] === "string")
        .map(([label, a, color]) => ({
          label: label.slice(0, 40),
          age: Math.min(LIFE - 1, Math.max(0, Math.round(a))),
          color: HEX.test(color) ? color : PALETTE[0],
        }))
        .filter((e) => e.label.trim().length > 0)
        .slice(0, MAX_EVENTS);
    }
  } catch {
    events = [];
  }

  const rawSpeed = Number(q.get("speed"));
  const speed = (SPEEDS as readonly number[]).includes(rawSpeed) ? (rawSpeed as Speed) : 1;
  return { age, born, events, speed };
}

export function serializeState(s: ClockState): string {
  const q = new URLSearchParams();
  q.set("age", String(s.age));
  if (s.born) q.set("born", s.born);
  if (s.events.length) q.set("ev", JSON.stringify(s.events.map((e) => [e.label, e.age, e.color])));
  if (s.speed !== 1) q.set("speed", String(s.speed));
  return q.toString();
}
