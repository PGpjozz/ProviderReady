import Link from "next/link";
import { notFound } from "next/navigation";
import { LearnerForm } from "@/components/learner";
import { Docs } from "@/components/docs";
import { fullName } from "@/components/view";
import { todayInSA } from "@/core/calendar";
import { FIELDS, blankLearner } from "@/core/qcto";
import { audit } from "@/server/ctx";
import { ProgressRow } from "@/components/progress";
import { progressFacts } from "@/server/progress";
import { isUuid, openGroup } from "@/server/group";
export const metadata = { title: "Learner" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string; lid: string }>; searchParams: Promise<{ show?: string }> }) {
  const { id, lid } = await params, { ctx, group: g } = await openGroup(id), today = todayInSA(), show = (await searchParams).show === "id";
  if (!ctx.isAdmin) notFound();
  if (lid === "new") return <section className="card"><h2>Add a learner</h2><p className="soft">You can save now and finish the details later.</p><LearnerForm learner={{ ...blankLearner(), nationality: "SA", resident: "SA", immigrant: "03", disability: "N" }} groupId={g.id} today={today} /></section>;
  if (!isUuid(lid)) notFound();
  const l = await ctx.run(async (tx) => {
    const l = await tx.learner.findFirst({ where: { id: lid, enrolments: { some: { groupId: g.id } } }, include: { evidence: { where: { removed: false }, include: { file: { select: { name: true } } }, orderBy: { createdAt: "desc" } } } });
    if (l && show) await audit(tx, ctx, `Viewed the ID number of ${fullName(l)}`, l.id);
    return l;
  });
  if (!l) notFound();
  const row = (await ctx.run((tx) => progressFacts(ctx, tx, g.id))).rows.find((r) => r.learnerId === l.id);
  const data = Object.fromEntries(FIELDS.map((f) => [f.key, !show && (f.key === "nationalId" || f.key === "altId") ? "" : l[f.key]])) as ReturnType<typeof blankLearner>;
  return <><section className="card"><Link href={`/groups/${g.id}`}>Back to learners</Link><div className="row"><h2>{fullName(l)}</h2>{row && <a className="btn" href={`/api/reports/learner/${row.enrolmentId}`}>Progress report (PDF)</a>}</div>{row && <ul className="list"><ProgressRow r={row} plain /></ul>}</section>
    <section className="card"><h2>Personal details</h2>    <LearnerForm key={String(show)} learner={data} groupId={g.id} learnerId={l.id} today={today} hidden={show ? undefined : { nationalId: l.nationalId.slice(-4), altId: l.altId.slice(-4), showLink: "?show=id" }} /></section>
    <section className="card"><h2>Documents</h2><Docs scope="learner" learnerId={l.id} today={today} canEdit canRemove items={l.evidence.map((e) => ({ id: e.id, type: e.type, fileId: e.fileId, name: e.file.name, expiresOn: e.expiresOn }))} /></section></>;
}
