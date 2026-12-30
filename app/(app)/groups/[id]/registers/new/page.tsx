import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { RegisterForm } from "@/components/register";
import { fullName } from "@/components/view";
import { nice, todayInSA } from "@/core/calendar";
import { openGroup } from "@/server/group";
export const metadata = { title: "New register" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ctx, can, group: g } = await openGroup((await params).id), today = todayInSA();
  if (!can.register) notFound();
  const rows = await ctx.run((tx) => tx.enrolment.findMany({ where: { groupId: g.id, withdrawn: "" }, orderBy: { createdAt: "asc" }, select: { id: true, learner: { select: { firstName: true, lastName: true } } } }));
  const stop = g.startDate > today ? `Training starts on ${nice(g.startDate)}. You can take the first register then.` : !rows.length ? "Add learners to this group first." : !g.programme.modules.length ? "Add the qualification’s modules in Settings first." : "";
  if (stop) return <section className="card"><div className="empty"><Icon name="pen" size={34} /><h2>Not ready for a register</h2><p>{stop}</p>{ctx.isAdmin && g.startDate <= today && <Link className="btn main" href={!rows.length ? `/groups/${g.id}/import` : "/settings?tab=programmes"}>{!rows.length ? "Import learners" : "Add modules"}</Link>}</div></section>;
  return <RegisterForm providerId={ctx.providerId} groupId={g.id} groupName={g.name} modules={g.programme.modules.map((m) => ({ id: m.id, name: `${m.code} ${m.title}` }))} learners={rows.map((r) => ({ id: r.id, name: fullName(r.learner) }))} today={today} start={g.startDate} time="08:00" />;
}
