import Link from "next/link";
import { Icon } from "@/components/icons";
import { count } from "@/components/view";
import { nice } from "@/core/calendar";
import { notFound } from "next/navigation";
import { openGroup } from "@/server/group";
export const metadata = { title: "Registers" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ctx, can, group: g } = await openGroup((await params).id);
  if (!can.register) notFound();
  const rows = await ctx.run((tx) => tx.registerSession.findMany({ where: { groupId: g.id }, orderBy: [{ date: "desc" }, { startTime: "desc" }], include: { module: { select: { code: true, title: true } }, marks: { select: { status: true } } } }));
  return <section className="card"><div className="row"><h2>{count(rows.length, "register")}</h2><Link className="btn main" href={`/groups/${g.id}/registers/new`}>Take a register</Link></div>
    {rows.length ? <ul className="list">{rows.map((r) => <li key={r.id} className="row"><div><Link href={`/groups/${g.id}/registers/${r.id}`}><b>{nice(r.date)}, {r.startTime}</b></Link><p className="small soft">{r.module.code} {r.module.title}</p></div><span className="tag">{r.marks.filter((m) => m.status !== "ABSENT").length} of {r.marks.length} attended</span></li>)}</ul> : <div className="empty"><Icon name="pen" size={34} /><h2>No registers yet</h2><p>Learners sign with a finger on your phone. If the signal drops, the register waits on the phone and sends later.</p></div>}</section>;
}
