import { redirect } from "next/navigation";
import { ActionForm } from "@/components/ui";
import { count, fullName } from "@/components/view";
import { todayInSA } from "@/core/calendar";
import { checkGroup } from "@/core/qcto";
import { DOCS } from "@/core/readiness";
import { setWithdrawn } from "@/server/actions";
import { openGroup } from "@/server/group";
export const metadata = { title: "Group" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ctx, group: g } = await openGroup((await params).id), today = todayInSA();
  if (!ctx.isAdmin) redirect(`/groups/${g.id}/results`);
  const rows = await ctx.run((tx) => tx.enrolment.findMany({ where: { groupId: g.id }, orderBy: { createdAt: "asc" }, include: { learner: { include: { evidence: { where: { removed: false }, select: { type: true, expiresOn: true } } } } } }));
  const active = rows.filter((r) => !r.withdrawn), gone = rows.filter((r) => r.withdrawn), issues = checkGroup(active.map((r) => r.learner), today).filter((i) => i.blocks), need = DOCS.filter((d) => d.scope === "learner");
  return <section className="card">
    <div className="row"><h2>{count(active.length, "learner")}</h2><div className="row"><a className="btn" href={`/groups/${g.id}/import`}>Import</a><a className="btn main" href={`/groups/${g.id}/learners/new`}>Add learner</a></div></div>
    {!active.length && <p>Import a spreadsheet, or add the first learner by hand.</p>}
    <ul className="list">{active.map(({ id, learner: l }) => {
      const n = issues.filter((i) => i.learnerId === l.id).length, docs = need.filter((d) => l.evidence.some((e) => e.type === d.type && (!e.expiresOn || e.expiresOn >= today))).length;
      return <li key={id} className="row"><div><a href={`/groups/${g.id}/learners/${l.id}`}><b>{fullName(l)}</b></a><p className="small soft">ID ending {(l.nationalId || l.altId).slice(-4) || "missing"}, {docs} of {need.length} documents</p></div>
        <div className="row"><span className={n ? "tag bad" : "tag good"}>{n ? count(n, "problem") : "Details complete"}</span><ActionForm action={setWithdrawn} button="Withdraw" plain confirm={`Withdraw ${fullName(l)} from this group? Their records are kept.`} className=""><input type="hidden" name="id" value={id} /></ActionForm></div></li>;
    })}</ul>
    {gone.length > 0 && <details><summary>{count(gone.length, "withdrawn learner")}</summary><ul className="list">{gone.map((r) => <li key={r.id} className="row"><span>{fullName(r.learner)}, {r.withdrawn}</span><ActionForm action={setWithdrawn} button="Put back" plain className=""><input type="hidden" name="id" value={r.id} /></ActionForm></li>)}</ul></details>}
  </section>;
}
