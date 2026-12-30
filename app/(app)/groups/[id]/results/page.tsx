import Link from "next/link";
import { Icon } from "@/components/icons";
import { ActionForm } from "@/components/ui";
import { fullName, sentence } from "@/components/view";
import { nice, todayInSA } from "@/core/calendar";
import { moderate, saveResults } from "@/server/actions";
import { openGroup } from "@/server/group";
export const metadata = { title: "Results" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ m?: string }> }) {
  const { ctx, can, group: g } = await openGroup((await params).id), today = todayInSA(), mods = g.programme.modules, chosen = (await searchParams).m, mod = mods.find((x) => x.id === chosen) ?? mods[0];
  const { rows, names } = await ctx.run(async (tx) => {
    const rows = await tx.enrolment.findMany({ where: { groupId: g.id, withdrawn: "" }, orderBy: { createdAt: "asc" }, select: { id: true, learner: { select: { firstName: true, lastName: true } }, results: { orderBy: { attempt: "asc" } } } });
    const ids = [...new Set(rows.flatMap((r) => r.results.flatMap((x) => [x.assessorId, x.moderatorId ?? x.assessorId])))];
    return { rows, names: new Map((await tx.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((u) => [u.id, u.name])) };
  });
  if (!mod || !rows.length) return <section className="card"><div className="empty"><Icon name="check" size={34} /><h2>{mod ? "No learners yet" : "No modules yet"}</h2><p>{ctx.isAdmin ? (mod ? "Results need learners in this group." : "Results need the qualification’s modules. You can paste the whole list at once.") : "Ask the owner or administrator to finish setting up this group."}</p>{ctx.isAdmin && <Link className="btn main" href={mod ? `/groups/${g.id}/import` : "/settings?tab=programmes"}>{mod ? "Import learners" : "Add modules"}</Link>}</div></section>;
  const latest = (r: typeof rows[number], id: string) => r.results.filter((x) => x.moduleId === id).at(-1);
  const waiting = rows.flatMap((r) => r.results.filter((x) => !x.moderatorId).map((x) => ({ ...x, name: fullName(r.learner), module: mods.find((m) => m.id === x.moduleId) })));
  const needs = rows.filter((r) => { const l = latest(r, mod.id); return !l || l.outcome === "NOT_YET_COMPETENT" || l.upheld === false; });
  return <>
    <section className="card"><h2>All results</h2><div className="scroll"><table><thead><tr><th>Learner</th>{mods.map((m) => <th key={m.id} title={m.title}>{m.code}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{fullName(r.learner)}</td>{mods.map((m) => { const l = latest(r, m.id); return <td key={m.id}>{!l ? "–" : <><span className={l.upheld === false ? "tag bad" : l.outcome === "COMPETENT" ? "tag good" : "tag wait"} title={sentence(l.outcome)}>{l.outcome === "COMPETENT" ? "C" : "NYC"}{l.attempt > 1 ? ` (${l.attempt})` : ""}</span><br /><span className="small soft">{l.upheld === false ? "Not agreed" : l.moderatorId ? "Moderated" : "To moderate"}</span></>}</td>; })}</tr>)}</tbody></table></div><p className="small soft">C is competent. NYC is not yet competent. The number in brackets is the attempt.</p></section>
    {can.assess && <section className="card"><h2>Record results</h2><form className="inline"><label>Module<select name="m" defaultValue={mod.id}>{mods.map((m) => <option key={m.id} value={m.id}>{m.code} {m.title}</option>)}</select></label><button className="btn">Show</button></form>
      {needs.length ? <ActionForm key={mod.id + rows.flatMap((r) => r.results).length} action={saveResults} button="Save results"><input type="hidden" name="groupId" value={g.id} /><input type="hidden" name="moduleId" value={mod.id} /><label>Assessed on<input type="date" name="on" required defaultValue={today} max={today} /></label>
        {needs.map((r) => <label key={r.id}>{fullName(r.learner)}<select name={`r-${r.id}`} defaultValue=""><option value="">No result</option><option value="COMPETENT">Competent</option><option value="NOT_YET_COMPETENT">Not yet competent</option></select></label>)}</ActionForm> : <p>Every learner is competent in {mod.code}.</p>}</section>}
    {!can.assess && ctx.isAdmin && <p className="banner">Only an assessor assigned to this group can record results. <Link href={`/groups/${g.id}/settings`}>Assign staff</Link></p>}
    <section className="card"><h2>Waiting for moderation</h2>{waiting.length ? <ul className="list">{waiting.map((x) => <li key={x.id}><p><b>{x.name}</b>, {x.module?.code}: {sentence(x.outcome)}</p><p className="small soft">Assessed by {names.get(x.assessorId)} on {nice(x.assessedOn)}</p>
      {can.moderate && (x.assessorId === ctx.user.id ? <p className="small">You assessed this, so someone else must moderate it.</p> : <div className="two"><ActionForm action={moderate} button="I agree"><input type="hidden" name="id" value={x.id} /><input type="hidden" name="decision" value="agree" /></ActionForm><details><summary>I don’t agree</summary><ActionForm action={moderate} button="Send back"><input type="hidden" name="id" value={x.id} /><input type="hidden" name="decision" value="disagree" /><label>Reason<textarea name="note" required maxLength={500} /></label></ActionForm></details></div>)}</li>)}</ul> : <p>Nothing is waiting.</p>}</section>
    {rows.some((r) => r.results.some((x) => x.upheld === false)) && <section className="card"><h2>Sent back by the moderator</h2><ul className="list">{rows.flatMap((r) => r.results.filter((x) => x.upheld === false).map((x) => <li key={x.id}><b>{fullName(r.learner)}</b>, {mods.find((m) => m.id === x.moduleId)?.code}<p>{x.moderationNote}</p><p className="small soft">{names.get(x.moderatorId!)}, {nice(x.moderatedOn)}</p></li>))}</ul></section>}
  </>;
}
