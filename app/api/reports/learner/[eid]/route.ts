import { nice, todayInSA } from "@/core/calendar";
import { audit, getCtx, getUser, groupRoles } from "@/server/ctx";
import { isUuid } from "@/server/group";
import { learnerPdf } from "@/server/pdf";
import { progressFacts } from "@/server/progress";
export async function GET(_: Request, { params }: { params: Promise<{ eid: string }> }) {
  const { eid } = await params;
  if (!isUuid(eid)) return new Response("Not found", { status: 404 });
  if (!(await getUser())) return new Response("Sign in first", { status: 401 });
  const ctx = await getCtx();
  const r = await ctx.run(async (tx) => {
    const e = await tx.enrolment.findUnique({ where: { id: eid }, select: { groupId: true, learnerId: true } });
    if (!e || !(await groupRoles(ctx, tx, e.groupId)).any) return null;
    const row = (await progressFacts(ctx, tx, e.groupId)).rows.find((x) => x.enrolmentId === eid);
    if (row) await audit(tx, ctx, `Downloaded the progress report of ${row.name}`, e.learnerId);
    return row;
  });
  if (!r) return new Response("Not found", { status: 404 });
  const g = r.group, say = (s: string) => s.toLowerCase().replaceAll("_", " ");
  const pdf = await learnerPdf({
    provider: ctx.providerName, learner: r.name, group: g.name, qualification: g.programme.title, today: todayInSA(), dates: `${nice(g.startDate)} to ${nice(g.endDate)}.`, progress: r.p,
    results: r.results.map((x) => [((m) => `${m?.code} ${m?.title}`)(g.programme.modules.find((m) => m.id === x.moduleId)), say(x.outcome), String(x.attempt), nice(x.assessedOn), x.upheld === false ? "not agreed" : x.moderatorId ? "agreed" : "waiting"]),
    logbook: r.logbook.map((l) => [nice(l.date), l.task, String(l.hours), l.status === "SIGNED" ? "signed by mentor" : "not signed"]), absences: r.marks.filter((m) => m.status === "ABSENT").map((m) => m.date).sort(),
  });
  return new Response(Buffer.from(pdf), { headers: { "Content-Type": "application/pdf", "Cache-Control": "private, no-store", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`Progress report ${r.name}.pdf`).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16))}` } });
}
