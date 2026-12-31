import { addDays, nice } from "./calendar.ts";
export type Status = "TRIAL" | "ACTIVE" | "PAUSED" | "ENDED";
type C = { status: Status; trialEnds: string | null; paidUntil: string | null };
// One label per customer, and whether it needs attention now.
export function standing(c: C, today: string): { label: string; tone: "" | "good" | "wait" | "bad"; act: boolean } {
  if (c.status === "ENDED") return { label: "Deleted", tone: "", act: false };
  if (c.status === "PAUSED") return { label: "Paused", tone: "wait", act: false };
  if (c.status === "TRIAL") return !c.trialEnds ? { label: "Free trial", tone: "", act: false } : c.trialEnds < today ? { label: "Trial ended", tone: "bad", act: true } : { label: `Trial until ${nice(c.trialEnds)}`, tone: c.trialEnds <= addDays(today, 7) ? "wait" : "", act: c.trialEnds <= addDays(today, 7) };
  return !c.paidUntil || c.paidUntil < today ? { label: "Payment due", tone: "bad", act: true } : { label: `Paid until ${nice(c.paidUntil)}`, tone: "good", act: false };
}
// The same day next month, or the last day when that month is shorter.
export function addMonth(d: string) {
  const [y, m, day] = d.split("-").map(Number), last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, last))).toISOString().slice(0, 10);
}
// A payment carries on from the paid-until date, unless that has already passed.
export const nextPaidUntil = (paidUntil: string | null, today: string) => addMonth(paidUntil && paidUntil > today ? paidUntil : today);
// WhatsApp needs the number with a country code and no plus.
export function whatsApp(phone: string) {
  const n = phone.replace(/[^\d+]/g, ""), out = n.startsWith("+") ? n.slice(1) : n.startsWith("00") ? n.slice(2) : n.startsWith("0") ? "27" + n.slice(1) : n;
  return /^\d{10,15}$/.test(out) ? out : "";
}
export const rand = (n: number) => `R${String(n).replace(/\B(?=(\d{3})+$)/g, " ")}`;
