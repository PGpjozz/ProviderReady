import "server-only";
import { addDays, todayInSA } from "../core/calendar";
import { docType } from "../core/readiness";
import { groupFilter, type Ctx } from "./ctx";
import type { Tx } from "./db";
export type Item = { date: string; title: string; note: string; link: string; kind: "due" | "expiry" | "training" };

// Every date that needs action: QCTO deadlines, expiry dates, and when training starts and ends.
export async function dateItems(ctx: Ctx, tx: Tx): Promise<Item[]> {
  const today = todayInSA(), from = addDays(today, -30);
  const groups = await tx.group.findMany({ where: { closed: false, ...groupFilter(ctx) }, include: { submissions: { orderBy: { version: "desc" }, take: 1, select: { status: true } } } });
  const docs = await tx.evidence.findMany({ where: { removed: false, expiresOn: { gte: from }, ...(ctx.isAdmin ? {} : { learnerId: null, OR: [{ groupId: null }, { groupId: { in: groups.map((g) => g.id) } }] }) }, include: { group: { select: { name: true } }, learner: { select: { id: true, firstName: true, lastName: true, enrolments: { take: 1, select: { groupId: true } } } } } });
  const programmes = ctx.isAdmin ? await tx.programme.findMany({ where: { accreditedUntil: { gte: from } } }) : [];
  return [
    ...groups.flatMap((g): Item[] => [
      ...(["SENT", "ACCEPTED"].includes(g.submissions[0]?.status) ? [] : [{ date: g.dueDate, title: "QCTO enrolment file due", note: g.name, link: ctx.isAdmin ? `/groups/${g.id}/enrolment` : `/groups/${g.id}`, kind: "due" as const }]),
      ...(g.startDate >= today ? [{ date: g.startDate, title: "Training starts", note: g.name, link: `/groups/${g.id}`, kind: "training" as const }] : []),
      ...(g.endDate >= from ? [{ date: g.endDate, title: "Training ends", note: g.name, link: `/groups/${g.id}`, kind: "training" as const }] : []),
    ]),
    ...docs.map((d): Item => ({ date: d.expiresOn, title: `${docType(d.type)?.name ?? "Document"} expires`, note: d.learner ? `${d.learner.firstName} ${d.learner.lastName}` : d.group?.name ?? ctx.providerName, kind: "expiry", link: d.learner ? `/groups/${d.learner.enrolments[0]?.groupId}/learners/${d.learner.id}` : d.groupId ? `/groups/${d.groupId}/documents` : "/evidence" })),
    ...programmes.map((p): Item => ({ date: p.accreditedUntil, title: "Accreditation ends", note: p.title, link: "/settings?tab=programmes", kind: "expiry" })),
  ].sort((a, b) => a.date.localeCompare(b.date));
}
