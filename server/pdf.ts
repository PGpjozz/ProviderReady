import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { nice } from "../core/calendar";
import type { Progress } from "../core/progress";
import type { Check } from "../core/readiness";
import type { Ctx } from "./ctx";
import { readiness } from "./facts";

const font = (n: string) => readFile(path.join(process.cwd(), "node_modules/dejavu-fonts-ttf/ttf", n));
const INK = rgb(0.08, 0.21, 0.23), SOFT = rgb(0.32, 0.41, 0.42), RED = rgb(0.66, 0.16, 0.11), GREEN = rgb(0.11, 0.42, 0.27);

async function newSheet(title: string) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit); doc.setTitle(title);
  return new Sheet(doc, await doc.embedFont(await font("DejaVuSans.ttf"), { subset: true }), await doc.embedFont(await font("DejaVuSans-Bold.ttf"), { subset: true }), title);
}
// Uses a built-in font, so it needs no font files.
export async function tinyPdf(title: string, body: string) {
  const doc = await PDFDocument.create(), p = doc.addPage([595, 842]);
  p.drawText(title, { x: 50, y: 760, size: 20 }); p.drawText(body, { x: 50, y: 730, size: 11 });
  return doc.save();
}

class Sheet {
  page!: PDFPage; y = 0;
  constructor(public doc: PDFDocument, public regular: PDFFont, public bold: PDFFont, public foot: string) { this.newPage(); }
  newPage() { this.page = this.doc.addPage([595, 842]); this.y = 792; }
  need(h: number) { if (this.y - h < 60) this.newPage(); }
  wrap(s: string, size: number, width: number, f: PDFFont) {
    const lines: string[] = []; let line = "";
    for (let w of s.replace(/\s+/g, " ").split(" ")) {
      while (f.widthOfTextAtSize(w, size) > width) { let n = w.length; while (f.widthOfTextAtSize(w.slice(0, n), size) > width) n--; if (line) lines.push(line); line = ""; lines.push(w.slice(0, n)); w = w.slice(n); }
      const t = line ? line + " " + w : w;
      if (f.widthOfTextAtSize(t, size) > width) { lines.push(line); line = w; } else line = t;
    }
    return [...lines, line];
  }
  text(s: string, { size = 10, bold = false, color = INK, x = 50, width = 495, gap = 4 } = {}) {
    const f = bold ? this.bold : this.regular;
    for (const l of this.wrap(s, size, width, f)) { this.need(size + 4); this.page.drawText(l, { x, y: this.y - size, size, font: f, color }); this.y -= size + 4; }
    this.y -= gap;
  }
  heading(s: string) { this.need(60); this.y -= 8; this.text(s, { size: 14, bold: true, gap: 6 }); }
  table(head: string[], widths: number[], rows: string[][]) {
    const row = (cells: string[], bold: boolean) => {
      const f = bold ? this.bold : this.regular, w = cells.map((c, i) => this.wrap(c, 8.5, widths[i] - 6, f)), h = Math.max(...w.map((x) => x.length)) * 12 + 5;
      this.need(h);
      let x = 50;
      w.forEach((lines, i) => { lines.forEach((l, j) => this.page.drawText(l, { x, y: this.y - 10 - j * 12, size: 8.5, font: f, color: INK })); x += widths[i]; });
      this.y -= h;
      this.page.drawLine({ start: { x: 50, y: this.y }, end: { x: 545, y: this.y }, thickness: 0.5, color: rgb(0.81, 0.86, 0.85) });
    };
    this.need(40); row(head, true); rows.forEach((r) => row(r, false)); this.y -= 8;
  }
  finish() {
    const pages = this.doc.getPages();
    pages.forEach((p, i) => p.drawText(`${this.foot.slice(0, 80)}, page ${i + 1} of ${pages.length}`, { x: 50, y: 30, size: 8, font: this.regular, color: SOFT }));
    return this.doc.save();
  }
  checks(items: Check[]) { for (const c of items) { this.need(30); this.page.drawCircle({ x: 55, y: this.y - 6, size: 4, color: c.done ? GREEN : RED }); this.text(`${c.done ? "In place" : "Gap"}: ${c.name}`, { x: 68, width: 477, bold: true, gap: 0 }); this.text(c.note, { x: 68, width: 477, size: 9, color: SOFT }); } }
}

export async function monitoringPdf(ctx: Ctx) {
  const data = await ctx.run(async (tx) => {
    const r = await readiness(ctx, tx);
    const groups = await tx.group.findMany({ where: { closed: false }, orderBy: { dueDate: "asc" }, include: {
      programme: { include: { modules: true } }, staff: true, submissions: { orderBy: { version: "asc" }, omit: { snapshot: true } },
      enrolments: { where: { withdrawn: "" }, orderBy: { createdAt: "asc" }, include: { learner: { select: { firstName: true, lastName: true } }, marks: { select: { status: true } }, results: { orderBy: { attempt: "asc" } }, logbook: { select: { status: true, hours: true } } } },
      sessions: { orderBy: { date: "asc" }, include: { module: { select: { code: true } }, marks: { include: { enrolment: { include: { learner: { select: { firstName: true, lastName: true } } } } }, orderBy: { enrolment: { createdAt: "asc" } } } } },
    } });
    const people = new Map((await tx.user.findMany({ where: { id: { in: [...new Set(groups.flatMap((g) => [...g.staff.map((s) => s.userId), ...g.sessions.map((s) => s.facilitatorId)]))] } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
    return { r, groups, people };
  }, 45000);
  const s = await newSheet(data.r.provider.name), doc = s.doc;
  const { r } = data, all = [...r.checks, ...r.groups.flatMap((g) => g.checks)];
  s.text(r.provider.name, { size: 20, bold: true });
  s.text(`Monitoring file, ${nice(r.today)}. Accreditation number ${r.provider.accreditationNumber}.`, { size: 11, color: SOFT });
  s.text(`${all.filter((c) => c.done).length} of ${all.length} items are in place.`, { size: 12, bold: true, gap: 10 });
  s.heading("Provider documents"); s.checks(r.checks);
  for (const g of data.groups) {
    s.newPage(); s.text(g.name, { size: 16, bold: true }); s.text(`${g.programme.title}, SAQA ID ${g.programme.qualificationId}. ${nice(g.startDate)} to ${nice(g.endDate)}. QCTO file due ${nice(g.dueDate)}.`, { color: SOFT });
    s.heading("Checklist"); s.checks(r.groups.find((x) => x.id === g.id)?.checks ?? []);
    if (g.staff.length) { s.heading("Staff"); s.table(["Name", "Role"], [300, 195], g.staff.map((x) => [data.people.get(x.userId) ?? "", x.role.toLowerCase()])); }
    if (g.submissions.length) { s.heading("Enrolment files"); s.table(["Version", "Learners", "Status", "Sent", "Reply"], [60, 70, 95, 120, 150], g.submissions.map((x) => [String(x.version), String(x.learnerCount), x.status.toLowerCase(), x.sentOn && nice(x.sentOn), x.repliedOn && nice(x.repliedOn)])); }
    if (g.enrolments.length) {
      s.heading("Learners"); s.table(["Learner", "Attendance", "Modules competent", "Signed workplace hours"], [195, 90, 100, 110], g.enrolments.map((e) => {
        const there = e.marks.filter((m) => m.status !== "ABSENT").length, comp = g.programme.modules.filter((m) => { const l = e.results.filter((x) => x.moduleId === m.id).at(-1); return l?.outcome === "COMPETENT" && l.upheld; }).length;
        return [`${e.learner.firstName} ${e.learner.lastName}`, e.marks.length ? `${Math.round((there / e.marks.length) * 100)}% of ${e.marks.length}` : "None yet", `${comp} of ${g.programme.modules.length}`, String(e.logbook.filter((l) => l.status === "SIGNED").reduce((n, l) => n + Number(l.hours), 0))];
      }));
    }
    for (const x of g.sessions) {
      s.need(90); s.heading(`Register, ${nice(x.date)}, ${x.startTime}, ${x.module.code}`); s.text(`Facilitator: ${data.people.get(x.facilitatorId) ?? ""}`, { size: 9, color: SOFT });
      for (const m of x.marks) {
        s.need(30);
        s.page.drawText(`${m.enrolment.learner.firstName} ${m.enrolment.learner.lastName}`.slice(0, 50), { x: 50, y: s.y - 16, size: 9, font: s.regular, color: INK });
        s.page.drawText(m.status.toLowerCase(), { x: 320, y: s.y - 16, size: 9, font: s.regular, color: INK });
        if (m.signature) try { const png = await doc.embedPng(Buffer.from(m.signature.split(",")[1], "base64")), k = Math.min(100 / png.width, 24 / png.height); s.page.drawImage(png, { x: 420, y: s.y - 26, width: png.width * k, height: png.height * k }); } catch { s.page.drawText("signature not readable", { x: 420, y: s.y - 16, size: 8, font: s.regular, color: RED }); }
        s.y -= 28;
      }
    }
  }
  return s.finish();
}

// One page or two about one learner, for a sponsor, an employer or the learner.
export function learnerPdf(d: { provider: string; learner: string; group: string; qualification: string; today: string; dates: string; progress: Progress; results: string[][]; logbook: string[][]; absences: string[] }) {
  return newSheet(`Progress report, ${d.learner}`).then((s) => {
    s.text(d.provider, { color: SOFT }); s.text(d.learner, { size: 20, bold: true }); s.text(`Progress report, ${nice(d.today)}. ${d.qualification}, ${d.group}. ${d.dates}`, { color: SOFT, gap: 10 });
    const p = d.progress;
    s.table(["Attendance", "Registers attended", "Modules competent", "Signed workplace hours"], [110, 125, 130, 130], [[p.attendance === null ? "None yet" : `${p.attendance}%`, `${p.attended} of ${p.registers}`, `${p.competent} of ${p.modules}`, String(p.hours)]]);
    s.heading("Results"); if (d.results.length) s.table(["Module", "Result", "Attempt", "Assessed", "Moderation"], [190, 95, 50, 75, 85], d.results); else s.text("No results yet.");
    s.heading("Workplace logbook"); if (d.logbook.length) s.table(["Date", "Task", "Hours", "Status"], [75, 270, 50, 100], d.logbook); else s.text("No entries yet.");
    s.heading("Absences"); s.text(d.absences.length ? d.absences.map(nice).join(", ") : "None recorded.");
    return s.finish();
  });
}
