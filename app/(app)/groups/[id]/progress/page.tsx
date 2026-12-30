import Link from "next/link";
import { ProgressRow, Weeks } from "@/components/progress";
import { count } from "@/components/view";
import { openGroup } from "@/server/group";
import { progressFacts } from "@/server/progress";
export const metadata = { title: "Progress" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ctx, group: g } = await openGroup((await params).id), f = await ctx.run((tx) => progressFacts(ctx, tx, g.id)), risky = f.rows.filter((r) => r.p.risks.length);
  if (!f.rows.length) return <section className="card"><h2>No learners yet</h2><p>Progress shows here once this group has learners, registers and results.</p></section>;
  return <><section className="card"><div className="row"><h2>{risky.length ? `${count(risky.length, "learner")} need${risky.length === 1 ? "s" : ""} attention` : "Nobody needs attention"}</h2><a className="btn" href={`/api/reports/group/${g.id}`}>Download (Excel)</a></div><Weeks weeks={f.weeks} target={f.target} /></section>
    <section className="card"><h2>Each learner</h2><ul className="list">{[...risky, ...f.rows.filter((r) => !r.p.risks.length)].map((r) => <ProgressRow key={r.enrolmentId} r={r} />)}</ul>
      <p className="small soft">A learner needs attention when attendance is under {f.target}% after five registers, when they miss three registers in a row, or when a module needs another attempt. {ctx.isAdmin && <Link href="/settings?tab=provider">Change the target</Link>}</p></section></>;
}
