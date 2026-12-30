import Link from "next/link";
import { Icon } from "@/components/icons";
import { ActionForm } from "@/components/ui";
import { StartDate } from "@/components/dates";
import { DueTag, count } from "@/components/view";
import { nice, todayInSA } from "@/core/calendar";
import { createGroup } from "@/server/actions";
import { getCtx, groupFilter } from "@/server/ctx";
export const metadata = { title: "Groups" };
export default async function Page() {
  const ctx = await getCtx(), today = todayInSA();
  const { groups, programmes, campuses } = await ctx.run(async (tx) => ({
    groups: await tx.group.findMany({ where: groupFilter(ctx), orderBy: [{ closed: "asc" }, { startDate: "desc" }], include: { _count: { select: { enrolments: { where: { withdrawn: "" } } } }, submissions: { orderBy: { version: "desc" }, take: 1, select: { status: true } } } }),
    programmes: await tx.programme.findMany({ orderBy: { title: "asc" } }), campuses: await tx.campus.findMany({ orderBy: { name: "asc" } }),
  }));
  return <><h1>Groups</h1><div className="two">
    <section className="card">{groups.length ? <ul className="list">{groups.map((g) => <li key={g.id} className="row"><div><Link href={`/groups/${g.id}`}><b>{g.name}</b></Link><p className="small soft">{count(g._count.enrolments, "learner")}, {g.startDate > today ? "starts" : "started"} {nice(g.startDate)}</p></div>{g.closed ? <span className="tag">Closed</span> : <DueTag status={g.submissions[0]?.status ?? "NONE"} dueDate={g.dueDate} today={today} />}</li>)}</ul> : <div className="empty"><Icon name="groups" size={34} /><h2>No groups yet</h2><p>{ctx.isAdmin ? "Add the first group to get its QCTO deadline and registers." : "Ask the owner or administrator to assign you to a group."}</p></div>}</section>
    {ctx.isAdmin && <section className="card"><h2>Add a group</h2>{!programmes.length ? <p>First <Link href="/settings?tab=programmes">add a qualification</Link>.</p> : <ActionForm action={createGroup} button="Add group">
      <label>Group name<input name="name" required maxLength={80} /></label>
      <label>Qualification<select name="programmeId" required>{programmes.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
      <label>Campus<select name="campusId" required>{campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <StartDate today={today} />
    </ActionForm>}</section>}
  </div></>;
}
