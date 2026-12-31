import Link from "next/link";
import { Desk } from "@/components/customers";
import { ShareLink } from "@/components/ui";
import { count } from "@/components/view";
import { nice, todayInSA } from "@/core/calendar";
import { rand, standing } from "@/core/customers";
import { appUrlBase } from "@/server/auth";
import { platformCtx, usage } from "@/server/platform";
export const metadata = { title: "Customers" };
const SHOW = [["all", "All"], ["act", "Need attention"], ["trial", "Trials"], ["paying", "Paying"], ["paused", "Paused"], ["deleted", "Deleted"]];
export default async function Page({ searchParams }: { searchParams: Promise<{ show?: string; q?: string }> }) {
  const { user, run } = await platformCtx(), s = await searchParams, show = SHOW.some(([k]) => k === s.show) ? s.show! : "all", q = String(s.q ?? "").trim().toLowerCase(), today = todayInSA();
  const { rows, used, month } = await run(async (tx) => ({ rows: await tx.customer.findMany({ orderBy: { createdAt: "desc" } }), used: await usage(tx, user.id), month: await tx.payment.aggregate({ where: { date: { startsWith: today.slice(0, 7) } }, _sum: { amount: true } }) }));
  const all = rows.map((c) => { const u = used.find((x) => x.provider === c.providerId); return { c, u, name: u?.name ?? c.name, at: standing(c, today) }; }), live = all.filter((x) => x.c.status !== "ENDED");
  const pick = (k: string) => k === "deleted" ? all.filter((x) => x.c.status === "ENDED") : live.filter((x) => k === "act" ? x.at.act : k === "trial" ? x.c.status === "TRIAL" : k === "paying" ? x.c.status === "ACTIVE" : k === "paused" ? x.c.status === "PAUSED" : true);
  const paying = pick("paying"), list = pick(show).filter((x) => !q || [x.name, x.c.contactName, ...(x.u?.owners.flatMap((o) => [o.name, o.email]) ?? [])].some((t) => t.toLowerCase().includes(q))).sort((a, b) => Number(b.at.act) - Number(a.at.act));
  return <Desk><h1>Customers</h1>
    {!user.twoStep && <p className="banner">This page controls every provider’s access. <Link href="/account">Turn on two-step sign-in</Link> to protect it.</p>}
    <section className="stats" aria-label="Numbers"><div><b>{paying.length}</b><span>paying customers</span></div><div><b>{rand(paying.reduce((n, x) => n + (x.c.price ?? 0), 0))}</b><span>expected each month</span></div><div><b>{rand(month._sum.amount ?? 0)}</b><span>received this month</span></div><Link href="/customers?show=act"><b>{pick("act").length}</b><span>need attention</span></Link></section>
    <nav className="tabs" aria-label="Show">{SHOW.map(([k, t]) => <Link key={k} href={`/customers?show=${k}`} aria-current={k === show ? "page" : undefined}>{t} ({pick(k).length})</Link>)}</nav>
    <form className="inline"><input type="hidden" name="show" value={show} /><label>Find a provider or owner<input name="q" type="search" defaultValue={s.q ?? ""} /></label><button className="btn">Find</button></form>
    <section className="card">{list.length ? <ul className="list">{list.map(({ c, u, name, at }) => <li key={c.id} className="row"><div><Link href={`/customers/${c.id}`}><b>{name}</b></Link><p className="small soft">{c.contactName || u?.owners[0]?.name || "No contact"}{c.price != null && `, ${rand(c.price)} a month`}</p>{u && <p className="small soft">{count(u.learners, "learner")}, {u.last_used ? `last used ${nice(todayInSA(u.last_used))}` : "not used yet"}</p>}</div><span className={`tag ${at.tone}`}>{at.label}</span></li>)}</ul> : <p>{q ? "Nobody matches that." : "Nobody here."}</p>}</section>
    <section className="card"><h2>Add a customer</h2><p>Send this link to a training provider. When they add their provider, they show up here on a free trial.</p><ShareLink link={`${appUrlBase()}/sign-up`} /></section>
  </Desk>;
}
