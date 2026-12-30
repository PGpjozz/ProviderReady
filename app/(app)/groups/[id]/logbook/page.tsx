import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { ActionForm } from "@/components/ui";
import { count, fullName } from "@/components/view";
import { nice, todayInSA } from "@/core/calendar";
import { addLogbook, deleteLogbook, sendLogbook } from "@/server/actions";
import { emailOn } from "@/server/email";
import { openGroup } from "@/server/group";
export const metadata = { title: "Logbook" };
const LABEL = { DRAFT: ["Not signed", "tag"], SENT_TO_MENTOR: ["With the mentor", "tag wait"], SIGNED: ["Signed", "tag good"], RETURNED: ["Returned", "tag bad"] };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ctx, can, group: g } = await openGroup((await params).id), today = todayInSA(), mods = g.programme.modules.filter((m) => m.workplace);
  if (!can.register) notFound();
  if (!mods.length) return <section className="card"><div className="empty"><Icon name="file" size={34} /><h2>No workplace modules</h2><p>The logbook records workplace hours, which a mentor signs from a link. {ctx.isAdmin ? "Mark a module as a workplace module to use it." : "Ask the owner or administrator to add a workplace module."}</p>{ctx.isAdmin && <Link className="btn main" href="/settings?tab=programmes">Open modules</Link>}</div></section>;
  const rows = await ctx.run((tx) => tx.enrolment.findMany({ where: { groupId: g.id, withdrawn: "" }, orderBy: { createdAt: "asc" }, select: { id: true, learner: { select: { firstName: true, lastName: true } }, logbook: { orderBy: { date: "desc" }, include: { module: { select: { code: true } } } } } }));
  return <><section className="card"><h2>Add an entry</h2><ActionForm action={addLogbook} button="Add entry" reset><div className="fields">
      <label>Learner<select name="enrolmentId" required>{rows.map((r) => <option key={r.id} value={r.id}>{fullName(r.learner)}</option>)}</select></label><label>Module<select name="moduleId" required>{mods.map((m) => <option key={m.id} value={m.id}>{m.code} {m.title}</option>)}</select></label>
      <label>Date<input type="date" name="date" required defaultValue={today} max={today} /></label><label>Hours<input name="hours" required inputMode="decimal" /></label></div>
      <label>What the learner did<textarea name="task" required maxLength={1000} /></label><label>Photo, if you have one<input type="file" name="file" accept="image/*" /></label></ActionForm></section>
    {rows.filter((r) => r.logbook.length).map((r) => { const open = r.logbook.filter((l) => l.status !== "SIGNED"), hours = r.logbook.filter((l) => l.status === "SIGNED").reduce((n, l) => n + Number(l.hours), 0); return <section key={r.id} className="card"><div className="row"><h2>{fullName(r.learner)}</h2><span className="tag">{hours} signed hours</span></div>
      <ul className="list">{r.logbook.map((l) => <li key={l.id}><div className="row"><b>{nice(l.date)}, {String(l.hours)} hours, {l.module.code}</b><span className={LABEL[l.status][1]}>{LABEL[l.status][0]}</span></div><p>{l.task}</p>{l.photoId && <a href={`/api/files/${l.photoId}`} target="_blank">Photo</a>}{l.signature && <p className="small soft">Signed by {l.mentorName} <img className="sig" src={l.signature} alt="Mentor’s signature" /></p>}{l.returnNote && <p className="err">{l.mentorName}: {l.returnNote}</p>}{l.status !== "SIGNED" && <ActionForm action={deleteLogbook} button="Delete" plain className="" confirm="Delete this entry? You can add a corrected one."><input type="hidden" name="id" value={l.id} /></ActionForm>}</li>)}</ul>
      {open.length > 0 && <details><summary>Get {count(open.length, "entry", "entries")} signed</summary><ActionForm action={sendLogbook} button="Make a signing link" className="inline"><input type="hidden" name="enrolmentId" value={r.id} /><label>Mentor’s name<input name="mentor" required defaultValue={r.logbook.find((l) => l.mentorName)?.mentorName} /></label>{emailOn() && <label>Mentor’s email, if you want it emailed<input name="email" type="email" /></label>}</ActionForm></details>}</section>; })}</>;
}
