import { todayInSA } from "@/core/calendar";
import { docType } from "@/core/readiness";
import { audit, getCtx, getUser } from "@/server/ctx";
import { monitoringPdf } from "@/server/pdf";
import { zipPath, zipResponse } from "@/server/zip";
export const maxDuration = 120;
export async function GET(req: Request) {
  if (!(await getUser())) return new Response("Sign in first", { status: 401 });
  const ctx = await getCtx();
  if (!ctx.isAdmin) return new Response("Not found", { status: 404 });
  const zip = new URL(req.url).searchParams.get("as") === "zip", name = `Monitoring file ${todayInSA()}`, pdf = await monitoringPdf(ctx);
  await ctx.run((tx) => audit(tx, ctx, `Downloaded the monitoring file (${zip ? "ZIP" : "PDF"})`));
  if (!zip) return new Response(Buffer.from(pdf), { headers: { "Content-Type": "application/pdf", "Cache-Control": "private, no-store", "Content-Disposition": `attachment; filename="${name}.pdf"` } });
  const { docs, subs } = await ctx.run(async (tx) => ({
    docs: await tx.evidence.findMany({ where: { removed: false }, include: { file: { select: { name: true } }, group: { select: { name: true } }, learner: { select: { firstName: true, lastName: true } } } }),
    subs: await tx.submission.findMany({ where: { status: { not: "READY" } }, include: { file: { select: { name: true } }, group: { select: { name: true } } } }),
  }));
  return zipResponse(ctx, name, [{ path: `${name}.pdf`, data: pdf }], [
    ...docs.map((d) => ({ fileId: d.fileId, path: zipPath(...(d.learner ? ["Learners", `${d.learner.firstName} ${d.learner.lastName}`] : d.group ? ["Groups", d.group.name] : ["Provider"]), `${docType(d.type)?.name} - ${d.file.name}`) })),
    ...subs.map((s) => ({ fileId: s.fileId, path: zipPath("Groups", s.group.name, "Enrolment files", `Version ${s.version} - ${s.file.name}`) })),
  ]);
}
