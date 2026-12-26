"use client";

import { useEffect, useRef } from "react";
import { LIFE, type LifeEvent } from "@/lib/state";

const C = 300;
const R_OUT = 262;
const R_IN = 222;
const DEG_PER_YEAR = 360 / LIFE;
/** Degrees per second at age 1 and speed 1×: one lap ("one felt year") per second. */
const BASE_DPS = 360;

function polar(r: number, deg: number): [number, number] {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(rad), C + r * Math.sin(rad)];
}

function annular(r0: number, r1: number, a0: number, a1: number): string {
  const large = a1 - a0 > 180 ? 1 : 0;
  const [x0, y0] = polar(r1, a0);
  const [x1, y1] = polar(r1, a1);
  const [x2, y2] = polar(r0, a1);
  const [x3, y3] = polar(r0, a0);
  const f = (n: number) => n.toFixed(2);
  return `M${f(x0)} ${f(y0)} A${r1} ${r1} 0 ${large} 1 ${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)} A${r0} ${r0} 0 ${large} 0 ${f(x3)} ${f(y3)} Z`;
}

export function degreesPerSecond(age: number, speed: number): number {
  return (BASE_DPS * speed) / Math.max(age, 1);
}

export default function LifeCircle({ age, events, speed }: { age: number; events: LifeEvent[]; speed: number }) {
  const handRef = useRef<SVGGElement>(null);
  const dpsRef = useRef(degreesPerSecond(age, speed));
  dpsRef.current = degreesPerSecond(age, speed);

  useEffect(() => {
    let angle = 0;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      angle = (angle + dpsRef.current * dt) % 360;
      const g = handRef.current;
      if (g) {
        g.setAttribute("transform", `rotate(${angle.toFixed(2)} ${C} ${C})`);
        g.setAttribute("data-angle", angle.toFixed(2));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const lapSeconds = 360 / dpsRef.current;
  const feltShare = Math.log(Math.max(age, 1)) / Math.log(LIFE);

  return (
    <svg
      data-testid="life-circle"
      viewBox="0 0 600 600"
      role="img"
      aria-label={`Life circle: ${age} of ${LIFE} years lived`}
      className="h-auto w-[min(92vw,78vh)] max-w-[720px] select-none"
    >
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#020617" />
        </radialGradient>
      </defs>
      <circle cx={C} cy={C} r={290} fill="url(#glow)" stroke="#334155" strokeWidth={1} />

      {/* Event wedges (behind the year ring) */}
      {events.map((e, i) => {
        const a0 = e.age * DEG_PER_YEAR;
        const a1 = a0 + DEG_PER_YEAR;
        const [lx, ly] = polar(R_IN - 18, a0 + DEG_PER_YEAR / 2);
        return (
          <g key={`${e.label}-${e.age}-${i}`}>
            <path
              data-testid="event-wedge"
              data-label={e.label}
              data-age={e.age}
              data-start-angle={a0.toFixed(2)}
              d={annular(48, 284, a0, a1)}
              fill={e.color}
              fillOpacity={0.8}
            >
              <title>{`${e.label} — age ${e.age}`}</title>
            </path>
            <circle cx={lx} cy={ly} r={5} fill={e.color} stroke="#020617" strokeWidth={2} />
          </g>
        );
      })}

      {/* Year ring: one segment per year of a 90-year life */}
      {Array.from({ length: LIFE }, (_, y) => {
        const filled = y < age;
        const hue = 200 - (y / LIFE) * 170;
        return (
          <path
            key={y}
            data-testid="year-seg"
            data-filled={filled ? "true" : "false"}
            d={annular(R_IN, R_OUT, y * DEG_PER_YEAR + 0.35, (y + 1) * DEG_PER_YEAR - 0.35)}
            fill={filled ? `hsl(${hue} 85% 60%)` : "#1e293b"}
            style={{ transition: "fill 300ms ease" }}
          />
        );
      })}

      {/* Decade ticks */}
      {Array.from({ length: LIFE / 10 }, (_, d) => {
        const [x, y] = polar(R_OUT + 16, d * 10 * DEG_PER_YEAR);
        return (
          <text key={d} x={x} y={y} fill="#64748b" fontSize={13} textAnchor="middle" dominantBaseline="middle">
            {d * 10}
          </text>
        );
      })}

      {/* Sweeping hand */}
      <g ref={handRef} data-testid="clock-hand" data-angle="0" data-dps={dpsRef.current.toFixed(3)}>
        <line x1={C} y1={C + 24} x2={C} y2={C - 276} stroke="#f8fafc" strokeWidth={3} strokeLinecap="round" />
        <circle cx={C} cy={C - 276} r={6} fill="#f8fafc" />
      </g>
      <circle cx={C} cy={C} r={8} fill="#f8fafc" />

      <text x={C} y={C - 58} textAnchor="middle" fill="#94a3b8" fontSize={15}>
        one lap = one year, as it feels at
      </text>
      <text x={C} y={C + 2} textAnchor="middle" fill="#f8fafc" fontSize={64} fontWeight={700}>
        {age}
      </text>
      <text x={C} y={C + 44} textAnchor="middle" fill="#94a3b8" fontSize={15}>
        {`lap takes ${lapSeconds < 10 ? lapSeconds.toFixed(1) : Math.round(lapSeconds)} s · ${Math.round(feltShare * 100)}% of felt life lived`}
      </text>
    </svg>
  );
}
