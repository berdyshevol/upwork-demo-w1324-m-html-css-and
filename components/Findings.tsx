"use client";

import { useState } from "react";
import { FINDINGS, feltLength, type Moment } from "@/lib/findings";

function Bar({ m, max, color }: { m: Moment; max: number; color: string }) {
  const felt = feltLength(m);
  return (
    <div>
      <div className="flex justify-between text-xs text-slate-400">
        <span>{m.label}</span>
        <span>{(felt * 100).toFixed(1)}% of life so far</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-slate-800">
        <div className="h-2 rounded-full" style={{ width: `${Math.max(4, (felt / max) * 100)}%`, background: color }} />
      </div>
    </div>
  );
}

export default function Findings() {
  const [i, setI] = useState(0);
  const f = FINDINGS[i];
  const n = FINDINGS.length;
  const max = Math.max(feltLength(f.a), feltLength(f.b));
  return (
    <section data-testid="finding" className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5" aria-live="polite">
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wider text-slate-500">Finding</span>
        <span data-testid="finding-index" className="text-xs text-slate-500">{i + 1} / {n}</span>
      </div>
      <h2 className="mt-2 text-base font-semibold text-slate-50">{f.title}</h2>
      <div className="mt-3 flex flex-col gap-2">
        <Bar m={f.a} max={max} color="#f97316" />
        <Bar m={f.b} max={max} color="#22d3ee" />
      </div>
      <p className="mt-3 text-sm leading-relaxed text-slate-300">{f.text}</p>
      <div className="mt-4 flex justify-between">
        <button type="button" aria-label="Previous finding" onClick={() => setI((i - 1 + n) % n)} className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:border-slate-500">← Prev</button>
        <button type="button" aria-label="Next finding" onClick={() => setI((i + 1) % n)} className="rounded-lg border border-slate-700 px-3 py-1.5 text-sm text-slate-300 hover:border-slate-500">Next →</button>
      </div>
    </section>
  );
}
