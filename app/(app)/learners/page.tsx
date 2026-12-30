import Link from "next/link";
import { fullName } from "@/components/view";
import { adminCtx } from "@/server/ctx";
export const metadata = { title: "Learners" };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const ctx = await adminCtx(), raw = (await searchParams).q, q = typeof raw === "string" ? raw.trim().slice(0, 60) : "";
  const words = q.split(/\s+/).filter(Boolean).slice(0, 4), has = (w: string) => ({ contains: w, mode: "insensitive" as const });
  const rows = await ctx.run((tx) => tx.learner.findMany({ where: { AND: words.map((w) => ({ OR: [{ firstName: has(w) }, { lastName: has(w) }, { nationalId: w }, { altId: w }] })) }, take: 100, orderBy: [{ lastName: "asc" }, { firstName: "asc" }], select: { id: true, firstName: true, lastName: true, enrolments: { select: { group: { select: { id: true, name: true } }, withdrawn: true } } } }));
  return <><h1>Learners</h1><form className="inline" role="search"><label>Find by name or full ID number<input name="q" defaultValue={q} /></label><button className="btn main">Search</button></form>
    <section className="card">{rows.length ? <ul className="list">{rows.map((l) => <li key={l.id}><b>{fullName(l)}</b>{l.enrolments.map((e) => <p key={e.group.id}><Link href={`/groups/${e.group.id}/learners/${l.id}`}>{e.group.name}</Link>{e.withdrawn && " (withdrawn)"}</p>)}</li>)}</ul> : <p>{q ? "No learner matches that." : "No learners yet. Open a group and import your spreadsheet."}</p>}{rows.length === 100 && <p className="small soft">Showing the first 100. Search to narrow the list.</p>}</section></>;
}
