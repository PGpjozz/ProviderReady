import Link from "next/link";
import { nice, workingDaysFrom, workingDaysLeft } from "@/core/calendar";
import type { Check } from "@/core/readiness";
export const count = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
export const fullName = (l: { firstName: string; lastName: string }) => `${l.firstName} ${l.lastName}`.trim();
export const lower = (s: string) => s.toLowerCase().replaceAll("_", " ");
export const sentence = (s: string) => lower(s).replace(/^./, (c) => c.toUpperCase());

export function DueTag({ status, dueDate, today }: { status: string; dueDate: string; today: string }) {
  if (status === "ACCEPTED") return <span className="tag good">Accepted</span>;
  if (status === "SENT") return <span className="tag wait">Sent, waiting</span>;
  const left = workingDaysLeft(today, dueDate);
  if (today > dueDate) return <span className="tag bad">{left < 0 ? `${count(-left, "working day")} late` : "Late"}</span>;
  return <span className={left <= 5 ? "tag bad" : "tag"}>{count(left, "working day")} left</span>;
}
export function DayStrip({ start, today }: { start: string; today: string }) {
  const days = workingDaysFrom(start, 21), late = today > days[20], next = days.find((d) => d >= today);
  return <div>
    <div className={late ? "days late" : "days"} role="img" aria-label={late ? "All 21 working days have passed" : `${days.filter((d) => d < today).length} of 21 working days have passed`}>
      {days.map((d) => <i key={d} title={nice(d)} className={d < today ? "past" : d === next && start <= today ? "now" : ""} />)}
    </div>
    <div className="row small soft"><span>{start > today ? "Starts" : "Started"} {nice(start)}</span><span>Due {nice(days[20])}</span></div>
  </div>;
}
export function Checks({ items }: { items: Check[] }) {
  return <ul className="list">{items.map((c) => <li key={c.name} className="item"><span className={c.done ? "dot on" : "dot"} role="img" aria-label={c.done ? "Done" : "Missing"} /><div><Link href={c.link}>{c.name}</Link><p className="small soft">{c.note}</p></div></li>)}</ul>;
}
