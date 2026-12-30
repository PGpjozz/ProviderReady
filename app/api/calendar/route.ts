import { createHash } from "node:crypto";
import { addDays, todayInSA } from "@/core/calendar";
import { appUrlBase } from "@/server/auth";
import { getCtx, getUser } from "@/server/ctx";
import { dateItems } from "@/server/dates";
// A calendar file for the phone, with a reminder at 08:00 three days before each date.
export async function GET() {
  if (!(await getUser())) return new Response("Sign in first", { status: 401 });
  const ctx = await getCtx(), today = todayInSA(), items = (await ctx.run((tx) => dateItems(ctx, tx))).filter((i) => i.date >= today);
  const esc = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, " "), day = (d: string) => d.replaceAll("-", ""), stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
  // Calendar files allow 75 bytes on a line. Longer lines continue after a space.
  const fold = (l: string) => { const out: string[] = []; let cur = ""; for (const c of l) { if (Buffer.byteLength(cur + c) > 73) { out.push(cur); cur = " "; } cur += c; } return [...out, cur].join("\r\n"); };
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ProviderReady//EN", ...items.flatMap((i) => ["BEGIN:VEVENT", `UID:${createHash("sha256").update(i.title + i.note + i.link).digest("hex").slice(0, 32)}@providerready`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${day(i.date)}`, `DTEND;VALUE=DATE:${day(addDays(i.date, 1))}`, `SUMMARY:${esc(`${i.title}: ${i.note}`)}`, `DESCRIPTION:${esc(appUrlBase() + i.link)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(i.title)}`, "TRIGGER:-P2DT16H", "END:VALARM", "END:VEVENT"]), "END:VCALENDAR", ""];
  return new Response(lines.map(fold).join("\r\n"), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, no-store", "Content-Disposition": 'attachment; filename="ProviderReady dates.ics"' } });
}
