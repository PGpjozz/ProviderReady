import { todayInSA } from "@/core/calendar";
import { audit, getUser, loadCtx, staffNames } from "@/server/ctx";
import { zipPath, zipResponse } from "@/server/zip";
export const maxDuration = 120;
export async function GET() {
  if (!(await getUser())) return new Response("Sign in first", { status: 401 });
  const ctx = await loadCtx();
  if (!ctx.isOwner) return new Response("Not found", { status: 404 });
  const { tables, files } = await ctx.run(async (tx) => {
    await audit(tx, ctx, "Downloaded all provider data");
    return { tables: { provider: await tx.provider.findMany(), staff: await staffNames(tx), campuses: await tx.campus.findMany(), qualifications: await tx.programme.findMany(), modules: await tx.module.findMany(), groups: await tx.group.findMany(), groupStaff: await tx.groupStaff.findMany(), learners: await tx.learner.findMany(), enrolments: await tx.enrolment.findMany(), enrolmentFiles: await tx.submission.findMany(), registers: await tx.registerSession.findMany({ include: { marks: true } }), results: await tx.moduleResult.findMany(), logbook: await tx.logbookEntry.findMany({ omit: { tokenHash: true } }), documents: await tx.evidence.findMany(), history: await tx.auditEvent.findMany() }, files: await tx.storedFile.findMany({ select: { id: true, name: true } }) };
  }, 60000);
  return zipResponse(ctx, `ProviderReady data ${todayInSA()}`, Object.entries(tables).map(([k, v]) => ({ path: `${k}.json`, data: JSON.stringify(v, null, 1) })), files.map((f) => ({ fileId: f.id, path: zipPath("files", `${f.id} ${f.name}`) })));
}
