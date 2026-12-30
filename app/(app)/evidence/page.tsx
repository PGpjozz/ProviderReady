import { Docs } from "@/components/docs";
import { Checks, count } from "@/components/view";
import { getCtx } from "@/server/ctx";
import { readiness } from "@/server/facts";
export const metadata = { title: "Monitoring file" };
export default async function Page() {
  const ctx = await getCtx();
  const { r, docs } = await ctx.run(async (tx) => ({ r: await readiness(ctx, tx), docs: await tx.evidence.findMany({ where: { removed: false, groupId: null, learnerId: null }, include: { file: { select: { name: true } } }, orderBy: { createdAt: "desc" } }) }));
  const all = [...r.checks, ...r.groups.flatMap((g) => g.checks)], done = all.filter((c) => c.done).length;
  return <><div><h1>{done === all.length ? "Everything on the checklist is in place" : `${count(all.length - done, "gap")} to close before a visit`}</h1></div>
    <section className="card"><h2>{done} of {all.length} in place</h2><div className="bar" role="img" aria-label={`${done} of ${all.length} in place`}><i style={{ width: `${(done / all.length) * 100}%` }} /></div>
      {ctx.isAdmin && <div className="row" style={{ justifyContent: "flex-start" }}><a className="btn main" href="/api/monitoring?as=pdf">Download the summary (PDF)</a><a className="btn" href="/api/monitoring?as=zip">Download with all documents (ZIP)</a></div>}
      <p className="small soft">This checklist follows the QCTO’s published monitoring guide. A full score does not guarantee the result of a visit.</p></section>
    <div className="two"><section className="card"><h2>Provider documents</h2><Docs scope="provider" today={r.today} canEdit={ctx.isAdmin} canRemove={ctx.isAdmin} notNeeded={r.provider.notNeeded} items={docs.map((e) => ({ id: e.id, type: e.type, fileId: e.fileId, name: e.file.name, expiresOn: e.expiresOn }))} /></section>
      <div style={{ display: "grid", gap: "1.25rem" }}>{r.groups.map((g) => <section key={g.id} className="card"><div className="row"><h2>{g.name}</h2><span className="tag">{g.checks.filter((c) => c.done).length} of {g.checks.length}</span></div><Checks items={g.checks.map((c) => (ctx.isAdmin || !/enrolment$|\/groups\/[^/]+$/.test(c.link) ? c : { ...c, link: `/groups/${g.id}/documents` }))} /></section>)}</div></div></>;
}
