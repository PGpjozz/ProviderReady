// Learner progress and early warnings. Pure functions.
import { addDays } from "./calendar.ts";
export type Mark = { date: string; status: string };
export type ResultFact = { moduleId: string; attempt: number; outcome: string; upheld: boolean | null };
export type Progress = { registers: number; attended: number; attendance: number | null; missedInARow: number; competent: number; modules: number; hours: number; risks: string[] };

export function progressOf(p: { marks: Mark[]; results: ResultFact[]; modules: { id: string; code: string }[]; signedHours: number }, target: number): Progress {
  const marks = [...p.marks].sort((a, b) => a.date.localeCompare(b.date)), attended = marks.filter((m) => m.status !== "ABSENT").length;
  let missedInARow = 0;
  for (let i = marks.length - 1; i >= 0 && marks[i].status === "ABSENT"; i--) missedInARow++;
  const latest = p.modules.map((m) => ({ m, r: p.results.filter((x) => x.moduleId === m.id).sort((a, b) => b.attempt - a.attempt)[0] }));
  const attendance = marks.length ? Math.round((attended / marks.length) * 100) : null, risks: string[] = [];
  if (missedInARow >= 3) risks.push(`Missed the last ${missedInARow} registers`);
  // One absence out of two says little, so the target only counts from five registers.
  if (attendance !== null && marks.length >= 5 && attendance < target) risks.push(`Attendance is ${attendance}%`);
  const redo = latest.filter((x) => x.r && (x.r.outcome === "NOT_YET_COMPETENT" || x.r.upheld === false)).map((x) => x.m.code);
  if (redo.length) risks.push(`Needs another attempt at ${redo.join(", ")}`);
  return { registers: marks.length, attended, attendance, missedInARow, competent: latest.filter((x) => x.r?.outcome === "COMPETENT" && x.r.upheld !== false).length, modules: p.modules.length, hours: p.signedHours, risks };
}

// Attendance for each of the last `weeks` weeks, Monday to Sunday. A week with no register has no rate.
export function weekly(marks: Mark[], today: string, weeks = 8) {
  const monday = addDays(today, -((new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7));
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(monday, (i - weeks + 1) * 7), end = addDays(start, 6), mine = marks.filter((m) => m.date >= start && m.date <= end), attended = mine.filter((m) => m.status !== "ABSENT").length;
    return { start, total: mine.length, attended, rate: mine.length ? Math.round((attended / mine.length) * 100) : null };
  });
}
