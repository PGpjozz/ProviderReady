import Link from "next/link";
import { nice, todayInSA } from "@/core/calendar";
import { getCtx } from "@/server/ctx";
import { dateItems } from "@/server/dates";
export const metadata = { title: "Calendar" };
const month = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-ZA", { month: "long", year: "numeric", timeZone: "UTC" });
export default async function Page() {
  const ctx = await getCtx(), today = todayInSA(), items = await ctx.run((tx) => dateItems(ctx, tx));
  // Past deadlines still need action. Past training dates don't.
  const late = items.filter((i) => i.date < today && i.kind !== "training"), next = items.filter((i) => i.date >= today), months = [...new Set(next.map((i) => month(i.date)))];
  const list = (xs: typeof items) => <ul className="list dates">{xs.map((i, n) => <li key={n}><time dateTime={i.date} title={nice(i.date)}><b>{+i.date.slice(8)}</b>{new Date(i.date + "T00:00:00Z").toLocaleDateString("en-ZA", { weekday: "short", timeZone: "UTC" })}</time><div><Link href={i.link}><b>{i.title}</b></Link><p className="small soft">{i.note}</p></div>{i.date < today ? <span className="tag bad">{i.kind === "due" ? "Late" : "Expired"}, {nice(i.date)}</span> : i.kind === "due" ? <span className="tag wait">QCTO deadline</span> : null}</li>)}</ul>;
  return <><div className="row"><h1>Calendar</h1>{next.length > 0 && <a className="btn" href="/api/calendar">Add to my phone’s calendar</a>}</div>
    {late.length > 0 && <section className="card"><h2>Overdue</h2>{list(late)}</section>}
    {months.map((m) => <section key={m} className="card"><h2>{m}</h2>{list(next.filter((i) => month(i.date) === m))}</section>)}
    {!items.length && <section className="card"><h2>No dates yet</h2><p>QCTO deadlines, training dates and document expiry dates show here once you add a group.</p>{ctx.isAdmin && <div><Link className="btn main" href="/groups">Add a group</Link></div>}</section>}</>;
}
