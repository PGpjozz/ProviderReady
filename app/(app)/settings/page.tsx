import Link from "next/link";
import { Campuses, DeleteInvite, Programmes } from "@/components/setup";
import { DeleteProvider } from "@/components/provider";
import { ActionForm } from "@/components/ui";
import { lower, sentence } from "@/components/view";
import { nice } from "@/core/calendar";
import { addMyRole, inviteStaff, removeRole, saveProvider, uploadTemplate } from "@/server/actions";
import { adminCtx, staffNames } from "@/server/ctx";
import { emailOn } from "@/server/email";
export const metadata = { title: "Settings" };
const TABS = [["programmes", "Qualifications"], ["template", "QCTO template"], ["staff", "Staff"], ["provider", "Provider"], ["history", "History"]];
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const want = (await searchParams).tab, tab = TABS.some(([k]) => k === want) ? want : "programmes";
  const ctx = await adminCtx();
  const d = await ctx.run(async (tx) => {
    const p = await tx.provider.findUniqueOrThrow({ where: { id: ctx.providerId } });
    return { p, template: p.templateFileId ? await tx.storedFile.findUnique({ where: { id: p.templateFileId }, select: { id: true, name: true, createdAt: true } }) : null, campuses: await tx.campus.findMany({ orderBy: { name: "asc" } }), programmes: await tx.programme.findMany({ orderBy: { title: "asc" }, include: { modules: { orderBy: { code: "asc" } } } }), staff: await staffNames(tx), invites: await tx.invite.findMany({ where: { acceptedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } }), log: await tx.auditEvent.findMany({ orderBy: { createdAt: "desc" }, take: 50 }) };
  });
  return <><h1>Settings</h1><nav className="tabs" aria-label="Settings">{TABS.map(([k, t]) => <Link key={k} href={`/settings?tab=${k}`} aria-current={k === tab ? "page" : undefined}>{t}</Link>)}</nav>
    {tab === "programmes" && <Programmes items={d.programmes} />}
    {tab === "template" && <section className="card"><h2>QCTO learner template</h2><p>{d.template ? <>Using <a href={`/api/files/${d.template.id}`}>{d.template.name}</a>, uploaded {nice(d.template.createdAt.toISOString().slice(0, 10))}.</> : "Upload the blank Excel file the QCTO gave you. The app fills in a copy and never changes its headings."}</p>
      <ActionForm action={uploadTemplate} button={d.template ? "Replace template" : "Upload template"} busy="Checking" reset><label>Blank QCTO template (.xlsx)<input type="file" name="file" required accept=".xlsx" /></label></ActionForm>
      <p className="small soft">The checks follow the QCTO specification dated June 2022. Ask the QCTO if a newer version applies to you.</p></section>}
    {tab === "staff" && <section className="card" id="staff"><h2>Staff</h2><ul className="list">{d.staff.map((s) => <li key={s.membershipId} className="row"><div><b>{s.name}</b><p className="small soft">{sentence(s.role)}, {s.email}</p></div>{ctx.isOwner && <ActionForm action={removeRole} button="Remove" plain className="" confirm={`Remove ${s.name} as ${lower(s.role)}?`}><input type="hidden" name="id" value={s.membershipId} /></ActionForm>}</li>)}</ul>
      {d.invites.length > 0 && <><h3>Waiting to join</h3><ul className="list">{d.invites.map((i) => <li key={i.id} className="row"><span>{i.name}, {lower(i.role)}</span>{ctx.isOwner && <DeleteInvite id={i.id} name={i.name} />}</li>)}</ul></>}
      {ctx.isOwner ? <><details><summary>Invite someone</summary><ActionForm action={inviteStaff} button="Make an invitation"><label>Name<input name="name" required maxLength={100} /></label><label>Role<select name="role">{["ADMIN", "FACILITATOR", "ASSESSOR", "MODERATOR", "OWNER"].map((r) => <option key={r} value={r}>{r === "ADMIN" ? "Administrator" : sentence(r)}</option>)}</select></label>{emailOn() && <label>Email, if you want it sent for you<input type="email" name="email" /></label>}</ActionForm></details>
        <details><summary>Give yourself a teaching role</summary><ActionForm action={addMyRole} button="Add role"><label>Role<select name="role"><option value="FACILITATOR">Facilitator</option><option value="ASSESSOR">Assessor</option><option value="MODERATOR">Moderator</option></select></label></ActionForm></details></> : <p className="small soft">Only an owner can invite or remove staff.</p>}</section>}
    {tab === "provider" && <><section className="card"><h2>Provider details</h2><ActionForm action={saveProvider} button="Save"><label>Name, exactly as on the accreditation letter<input name="name" required defaultValue={d.p.name} /></label><label>Accreditation number<input name="number" required defaultValue={d.p.accreditationNumber} /></label><label>SDP code<input name="sdp" defaultValue={d.p.sdpCode} maxLength={50} /></label><label>Attendance target, in percent<input name="target" type="number" min={1} max={100} required defaultValue={d.p.attendanceTarget} /></label><p className="small soft">Learners below this target show as needing attention. Ask your funder which target applies to you.</p></ActionForm></section><Campuses items={d.campuses} />{ctx.isOwner && <section className="card"><h2>Your data</h2><p>Download everything your provider has stored, including documents.</p><a className="btn" href="/api/export">Download all data (ZIP)</a></section>}{ctx.isOwner && !ctx.sample && <DeleteProvider name={d.p.name} />}</>}
    {tab === "history" && <section className="card"><h2>Latest changes</h2><ul className="list">{d.log.map((l) => <li key={l.id}><p>{l.action}</p><p className="small soft">{l.who}, {l.createdAt.toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg", dateStyle: "medium", timeStyle: "short" })}</p></li>)}</ul></section>}
  </>;
}
