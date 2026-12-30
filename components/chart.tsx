"use client";
import { useState } from "react";
type Week = { start: string; label: string; total: number; attended: number; rate: number | null };
// One bar for each week. The value of the chosen week is written above the chart, so it also works by touch and keyboard.
export function AttendanceChart({ weeks, target }: { weeks: Week[]; target: number }) {
  const last = weeks.findLastIndex((w) => w.rate !== null), [at, setAt] = useState(last), w = weeks[at];
  return <div className="chart">
    <p className="small" aria-live="polite">{w && (w.rate === null ? <>Week of {w.label}: no registers</> : <><b>{w.rate}%</b> in the week of {w.label}, {w.attended} of {w.total} attended</>)}</p>
    <div className="plot"><i className="goal" style={{ bottom: `${target}%` }}><span>{target}% target</span></i>
      {weeks.map((x, i) => <button key={x.start} type="button" className="col" aria-pressed={i === at} aria-label={`Week of ${x.label}: ${x.rate === null ? "no registers" : `${x.rate}%`}`} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => setAt(i)}><i style={{ height: `${x.rate ?? 0}%` }} /></button>)}</div>
    <div className="axis small soft" aria-hidden="true">{weeks.map((x, i) => <span key={x.start}>{i % 2 === weeks.length % 2 ? "" : x.label}</span>)}</div>
  </div>;
}
