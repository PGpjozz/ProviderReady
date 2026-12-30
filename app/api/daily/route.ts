import { timingSafeEqual } from "node:crypto";
import { addDays, isWorkingDay, nice, todayInSA, workingDaysLeft } from "@/core/calendar";
import { docType } from "@/core/readiness";
import { appUrlBase } from "@/server/auth";
import { db, tenant } from "@/server/db";
import { emailOn, sendEmail } from "@/server/email";
export const maxDuration = 300;

// Vercel calls this each weekday at 07:00 South African time.
export async function GET(req: Request) {
  const got = Buffer.from(req.headers.get("authorization") ?? ""), want = Buffer.from(`Bearer ${process.env.CRON_SECRET}`);
  if (!process.env.CRON_SECRET || got.length !== want.length || !timingSafeEqual(got, want)) return new Response("Not allowed", { status: 401 });
  const today = todayInSA();
  if (!emailOn()) return Response.json({ sent: 0, note: "Email is not set up" });
  if (!isWorkingDay(today)) return Response.json({ sent: 0, note: "Not a working day" });
  let sent = 0;
  for (const { id } of await db.$queryRaw<{ id: string }[]>`SELECT provider_ids_for_daily_job() AS id`) {
    try {
      await tenant(id, async (tx) => {
        const groups = await tx.group.findMany({ where: { closed: false }, include: { submissions: { orderBy: { version: "desc" }, take: 1, select: { status: true } }, reminders: { select: { kind: true } } } });
        const due = groups.filter((g) => !["SENT", "ACCEPTED"].includes(g.submissions[0]?.status)).map((g) => { const left = workingDaysLeft(today, g.dueDate); return { g, left, kind: today > g.dueDate ? `LATE_${today}` : `DUE_${g.dueDate}_${[1, 5, 10].find((n) => left <= n) ?? "LATER"}` }; }).filter((x) => !x.kind.endsWith("LATER") && x.g.startDate <= today && !x.g.reminders.some((r) => r.kind === x.kind));
        const docs = await tx.evidence.findMany({ where: { removed: false, expiresOn: { in: [addDays(today, 30), addDays(today, 7), today] } } });
        if (!due.length && !docs.length) return;
        const admins = await tx.membership.findMany({ where: { role: { in: ["OWNER", "ADMIN"] } }, include: { user: { select: { email: true } } } });
        const lines = [...due.map((x) => `${x.g.name}: the QCTO enrolment file ${today > x.g.dueDate ? `was due on ${nice(x.g.dueDate)}` : `is due on ${nice(x.g.dueDate)}, ${x.left} working ${x.left === 1 ? "day" : "days"} left`}.\n${appUrlBase()}/groups/${x.g.id}/enrolment`), ...docs.map((d) => `${docType(d.type)?.name} expires on ${nice(d.expiresOn)}.\n${appUrlBase()}/evidence`)];
        let ok = false;
        for (const email of new Set(admins.map((a) => a.user.email))) ok = (await sendEmail([email], due.some((x) => today > x.g.dueDate) ? "Late QCTO enrolment file" : "ProviderReady reminder", lines.join("\n\n"))) || ok;
        if (ok) { sent++; await tx.reminder.createMany({ data: due.map((x) => ({ providerId: id, groupId: x.g.id, kind: x.kind })), skipDuplicates: true }); }
      }, 60000);
    } catch (e) { console.error("Reminder failed for one provider", e); }
  }
  return Response.json({ sent });
}
