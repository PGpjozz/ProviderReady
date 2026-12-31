import { z } from "zod";
import { todayInSA } from "@/core/calendar";
import { realDate } from "@/core/qcto";
import { audit, getUser, groupRoles, loadCtx, myProviders } from "@/server/ctx";

const Body = z.object({
  providerId: z.uuid(), clientId: z.uuid(), groupId: z.uuid(), moduleId: z.uuid(), date: z.string().refine(realDate), startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  marks: z.array(z.object({ enrolmentId: z.uuid(), status: z.enum(["PRESENT", "LATE", "ABSENT"]), signature: z.string().max(80000).regex(/^(data:image\/png;base64,[A-Za-z0-9+/=]+)?$/) })).min(1).max(200),
});
const no = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json")) return no(415, "Send JSON.");
  const user = await getUser();
  if (!user) return no(401, "Sign in again.");
  if (!user.agreed || !(await myProviders(user.id)).length) return no(403, "Open ProviderReady to finish signing in.");
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) { console.error("Register refused", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.code}`)); return no(400, "This register is not complete."); }
  const b = parsed.data, ctx = await loadCtx();
  if (ctx.paused) return no(403, "Access for this provider is paused.");
  if (ctx.providerId !== b.providerId) return no(409, "Switch to the provider this register belongs to.");
  if (b.marks.some((m) => m.status !== "ABSENT" && !m.signature)) return no(400, "Every learner who attended must sign.");
  if (new Set(b.marks.map((m) => m.enrolmentId)).size !== b.marks.length) return no(400, "A learner is listed twice.");
  try {
    return await ctx.run(async (tx) => {
      if (!(await groupRoles(ctx, tx, b.groupId)).register) return no(403, "You are not a facilitator on this group.");
      if (await tx.registerSession.findUnique({ where: { providerId_clientId: { providerId: b.providerId, clientId: b.clientId } } })) return Response.json({ ok: true });
      const g = await tx.group.findUnique({ where: { id: b.groupId } });
      if (!g) return no(403, "This group is not on your system.");
      if (b.date < g.startDate || b.date > todayInSA()) return no(400, "The register date is before training started, or in the future.");
      const module = await tx.module.findFirst({ where: { id: b.moduleId, programmeId: g.programmeId } });
      if (!module) return no(400, "This module is not part of the group’s qualification.");
      if ((await tx.enrolment.count({ where: { groupId: g.id, id: { in: b.marks.map((m) => m.enrolmentId) } } })) !== b.marks.length) return no(400, "A learner on this register is not in the group.");
      const s = await tx.registerSession.create({ data: { providerId: b.providerId, groupId: g.id, moduleId: module.id, date: b.date, startTime: b.startTime, facilitatorId: ctx.user.id, clientId: b.clientId } });
      await tx.attendanceMark.createMany({ data: b.marks.map((m) => ({ ...m, signature: m.status === "ABSENT" ? "" : m.signature, providerId: b.providerId, sessionId: s.id })) });
      await audit(tx, ctx, `Locked the ${b.date} register for ${g.name}, ${module.code}`, s.id);
      return Response.json({ ok: true });
    });
  } catch (e) {
    if ((e as { code?: string }).code !== "P2002") throw e;
    // Two sends of the same register can race. Only the exact same register counts as saved.
    const same = await ctx.run((tx) => tx.registerSession.findUnique({ where: { providerId_clientId: { providerId: b.providerId, clientId: b.clientId } } }));
    return same ? Response.json({ ok: true }) : no(409, "A register for this module, date and time was already saved.");
  }
}
