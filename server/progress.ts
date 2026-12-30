import "server-only";
import { todayInSA } from "../core/calendar";
import { progressOf, weekly } from "../core/progress";
import { groupFilter, type Ctx } from "./ctx";
import type { Tx } from "./db";

// Progress of every learner in the open groups this person may see, or in one group.
export async function progressFacts(ctx: Ctx, tx: Tx, groupId?: string) {
  const today = todayInSA(), { attendanceTarget: target } = await tx.provider.findUniqueOrThrow({ where: { id: ctx.providerId }, select: { attendanceTarget: true } });
  const groups = await tx.group.findMany({
    where: { ...(groupId ? { id: groupId } : { closed: false }), ...groupFilter(ctx) }, orderBy: { startDate: "asc" },
    include: { programme: { include: { modules: { orderBy: { code: "asc" } } } }, sessions: { orderBy: [{ date: "asc" }, { startTime: "asc" }], select: { id: true, date: true, module: { select: { code: true } } } },
      enrolments: { where: { withdrawn: "" }, orderBy: { createdAt: "asc" }, select: { id: true, learner: { select: { id: true, firstName: true, lastName: true } }, marks: { select: { status: true, sessionId: true } }, results: { orderBy: { attempt: "asc" } }, logbook: { orderBy: { date: "asc" }, select: { date: true, task: true, hours: true, status: true } } } } },
  });
  const rows = groups.flatMap((g) => {
    const dates = new Map(g.sessions.map((s) => [s.id, s.date]));
    return g.enrolments.map((e) => {
      const marks = e.marks.map((m) => ({ ...m, date: dates.get(m.sessionId) ?? "" }));
      return { enrolmentId: e.id, learnerId: e.learner.id, name: `${e.learner.firstName} ${e.learner.lastName}`.trim(), group: g, marks, results: e.results, logbook: e.logbook,
        p: progressOf({ marks, results: e.results, modules: g.programme.modules, signedHours: e.logbook.filter((l) => l.status === "SIGNED").reduce((n, l) => n + Number(l.hours), 0) }, target) };
    });
  });
  return { today, target, groups, rows, weeks: weekly(rows.flatMap((r) => r.marks), today) };
}
export type ProgressFacts = Awaited<ReturnType<typeof progressFacts>>;
