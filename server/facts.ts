import "server-only";
import { addDays, todayInSA } from "../core/calendar";
import { groupChecks, providerChecks, type GroupFacts } from "../core/readiness";
import { groupFilter, type Ctx } from "./ctx";
import type { Tx } from "./db";

// Everything the home page, monitoring file and PDF need to know, read once.
export async function readiness(ctx: Ctx, tx: Tx, groupId?: string) {
  const today = todayInSA();
  const provider = await tx.provider.findUniqueOrThrow({ where: { id: ctx.providerId } });
  const docs = await tx.evidence.findMany({ where: { removed: false }, select: { id: true, type: true, groupId: true, learnerId: true, expiresOn: true } });
  const rows = await tx.group.findMany({
    where: { closed: false, ...(groupId ? { id: groupId } : {}), ...groupFilter(ctx) }, orderBy: { dueDate: "asc" },
    include: {
      programme: { select: { title: true, modules: { select: { workplace: true } } } }, campus: { select: { name: true } },
      submissions: { orderBy: { version: "desc" }, take: 1, select: { status: true } },
      sessions: { orderBy: { date: "desc" }, select: { date: true } },
      enrolments: { where: { withdrawn: "" }, select: { learner: { select: { id: true, firstName: true, lastName: true } }, results: { select: { moderatorId: true } }, logbook: { select: { status: true } } } },
    },
  });
  const groups = rows.map((g) => {
    const results = g.enrolments.flatMap((e) => e.results), logbook = g.enrolments.flatMap((e) => e.logbook), last = g.sessions[0]?.date ?? "";
    const submission = g.submissions[0]?.status ?? "NONE";
    const facts: GroupFacts = {
      id: g.id, name: g.name, dueDate: g.dueDate, started: g.startDate <= today, late: today > g.dueDate, submission,
      learners: g.enrolments.map((e) => ({ id: e.learner.id, name: `${e.learner.firstName} ${e.learner.lastName}`.trim(), docs: docs.filter((d) => d.learnerId === e.learner.id && (!d.expiresOn || d.expiresOn >= today)).map((d) => d.type) })),
      registers: g.sessions.length, lastRegister: last, recentRegister: last >= addDays(today, -14),
      results: results.length, resultsMissingModeration: results.filter((r) => !r.moderatorId).length,
      logbook: logbook.length, unsignedLogbook: logbook.filter((l) => l.status !== "SIGNED").length, hasWorkplace: g.programme.modules.some((m) => m.workplace),
    };
    return { ...facts, startDate: g.startDate, programme: g.programme.title, campus: g.campus.name, registerToday: g.sessions.some((s) => s.date === today), checks: groupChecks(facts, docs, today) };
  });
  return { today, provider, checks: providerChecks(docs, today, provider.notNeeded), groups };
}
