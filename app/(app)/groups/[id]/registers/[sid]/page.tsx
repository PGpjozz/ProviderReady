import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/ui";
import { fullName, sentence } from "@/components/view";
import { nice } from "@/core/calendar";
import { correctMark } from "@/server/actions";
import { isUuid, openGroup } from "@/server/group";
export const metadata = { title: "Register" };
export default async function Page({ params }: { params: Promise<{ id: string; sid: string }> }) {
  const { id, sid } = await params, { ctx, can, group: g } = await openGroup(id);
  if (!can.register || !isUuid(sid)) notFound();
  const { s, log, who } = await ctx.run(async (tx) => {
    const s = await tx.registerSession.findFirst({ where: { id: sid, groupId: g.id }, include: { module: true, marks: { include: { enrolment: { include: { learner: { select: { firstName: true, lastName: true } } } } }, orderBy: { enrolment: { createdAt: "asc" } } } } });
    return { s, log: await tx.auditEvent.findMany({ where: { entityId: sid }, orderBy: { createdAt: "asc" } }), who: s && await tx.user.findUnique({ where: { id: s.facilitatorId }, select: { name: true } }) };
  });
  if (!s) notFound();
  return <><section className="card"><Link href={`/groups/${g.id}/registers`}>All registers</Link><div className="row"><div><h2>{nice(s.date)}, {s.startTime}</h2><p className="soft">{s.module.code} {s.module.title}. Taken by {who?.name}.</p></div><span className="tag good">Locked</span></div>
    <ul className="list">{s.marks.map((m) => <li key={m.id}><div className="row"><b>{fullName(m.enrolment.learner)}</b><div className="row"><span>{sentence(m.status)}</span>{m.signature && <img className="sig" src={m.signature} alt="Signature" />}</div></div>
      <details><summary className="small">Correct this</summary><ActionForm action={correctMark} button="Save correction" className="inline"><input type="hidden" name="id" value={m.id} /><label>Change to<select name="status" defaultValue="" required><option value="" disabled>Choose</option>{["PRESENT", "LATE", "ABSENT"].filter((x) => x !== m.status).map((x) => <option key={x} value={x}>{sentence(x)}</option>)}</select></label><label>Reason<input name="reason" required minLength={5} maxLength={300} /></label></ActionForm></details></li>)}</ul></section>
    <section className="card"><h2>History</h2><ul className="list">{log.map((l) => <li key={l.id}><p>{l.action}</p><p className="small soft">{l.who}, {l.createdAt.toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg", dateStyle: "medium", timeStyle: "short" })}</p></li>)}</ul></section></>;
}
