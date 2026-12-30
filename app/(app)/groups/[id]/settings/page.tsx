import Link from "next/link";
import { notFound } from "next/navigation";
import { StartDate } from "@/components/dates";
import { ActionForm } from "@/components/ui";
import { lower } from "@/components/view";
import { todayInSA } from "@/core/calendar";
import { assignStaff, saveGroup, unassignStaff } from "@/server/actions";
import { staffNames } from "@/server/ctx";
import { openGroup } from "@/server/group";
export const metadata = { title: "Staff and dates" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ctx, group: g } = await openGroup((await params).id);
  if (!ctx.isAdmin) notFound();
  const { staff, all } = await ctx.run(async (tx) => ({ staff: await tx.groupStaff.findMany({ where: { groupId: g.id } }), all: (await staffNames(tx)).filter((m) => !["OWNER", "ADMIN"].includes(m.role)) }));
  const free = all.filter((m) => !staff.some((s) => s.userId === m.userId && s.role === m.role));
  return <div className="two"><section className="card"><h2>Staff on this group</h2>
    <ul className="list">{staff.map((s) => <li key={s.id} className="row"><div><b>{all.find((m) => m.userId === s.userId)?.name ?? "Former staff member"}</b><p className="small soft">{lower(s.role)}</p></div><ActionForm action={unassignStaff} button="Remove" plain className=""><input type="hidden" name="id" value={s.id} /></ActionForm></li>)}{!staff.length && <li>Nobody is assigned yet.</li>}</ul>
    {free.length ? <ActionForm action={assignStaff} button="Assign"><input type="hidden" name="groupId" value={g.id} /><label>Add a person<select name="membershipId" required defaultValue=""><option value="" disabled>Choose</option>{free.map((m) => <option key={m.membershipId} value={m.membershipId}>{m.name}, {lower(m.role)}</option>)}</select></label></ActionForm>
      : <p>To add more people, <Link href="/settings?tab=staff">invite staff in Settings</Link>. Each result needs an assessor and a different moderator.</p>}
  </section><section className="card"><h2>Name and dates</h2><ActionForm action={saveGroup} button="Save"><input type="hidden" name="groupId" value={g.id} /><label>Group name<input name="name" required defaultValue={g.name} maxLength={80} /></label><StartDate today={todayInSA()} start={g.startDate} end={g.endDate} /><label className="box"><input type="checkbox" name="closed" defaultChecked={g.closed} />This group has finished</label></ActionForm></section></div>;
}
