import { notFound } from "next/navigation";
import { Tabs } from "@/components/nav";
import { DueTag } from "@/components/view";
import { todayInSA } from "@/core/calendar";
import { getCtx } from "@/server/ctx";
import { openGroup } from "@/server/group";
export default async function GroupLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const ctx = await getCtx(), { group: g, can } = await openGroup((await params).id);
  if (!g) notFound();
  const tabs: [string, string][] = [...(ctx.isAdmin ? [["", "Learners"], ["enrolment", "Enrolment file"]] as [string, string][] : []), ...(can.register ? [["registers", "Registers"]] as [string, string][] : []), ["results", "Results"], ...(can.register ? [["logbook", "Logbook"]] as [string, string][] : []), ["progress", "Progress"], ["documents", "Documents"], ...(ctx.isAdmin ? [["settings", "Staff and dates"]] as [string, string][] : [])];
  return <><div className="row"><div><p className="soft">{g.programme.title}</p><h1>{g.name}</h1></div>{g.closed ? <span className="tag">Closed</span> : <DueTag status={g.submissions[0]?.status ?? "NONE"} dueDate={g.dueDate} today={todayInSA()} />}</div>
    <Tabs base={`/groups/${g.id}`} items={tabs} />{children}</>;
}
