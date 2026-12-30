import "server-only";
import { addDays, dueDate, isWorkingDay, todayInSA, workingDaysFrom } from "../core/calendar";
import { RULES, blankLearner, rowFor } from "../core/qcto";
import { DOCS } from "../core/readiness";
import { buildEnrolmentFile } from "./excel";
import { saveFile } from "./files";
import { tinyPdf } from "./pdf";
import { SQUIGGLES } from "./sample-signatures";
import type { Tx } from "./db";

type Staff = { me: string; facilitator: string; assessor: string; moderator: string };
const PEOPLE: [string, string, string, string, string][] = [
  ["Naledi", "Mokoena", "F", "Set", "BA"], ["Thabo", "Khumalo", "M", "Zul", "BA"], ["Ayesha", "Patel", "F", "Eng", "BI"], ["Rofhiwa", "Mudau", "M", "Tsh", "BA"], ["Lerato", "Molefe", "F", "Ses", "BA"], ["Johan", "Botha", "M", "Afr", "Wh"], ["Nomsa", "Dube", "F", "Nde", "BA"], ["Chantel", "Jacobs", "F", "Afr", "BC"],
  ["Sizwe", "Zulu", "M", "Zul", "BA"], ["Tintswalo", "Baloyi", "F", "Xit", "BA"], ["Lwazi", "Mthembu", "M", "Xho", "BA"], ["Karabo", "Phiri", "F", "Sep", "BA"], ["Ryan", "Naidoo", "M", "Eng", "BI"], ["Zanele", "Nkosi", "F", "Swa", "BA"],
];

// Fills a new sample academy. All people are made up, and none has a real ID number.
export async function fillSample(tx: Tx, providerId: string, who: Staff) {
  const today = todayInSA(), at = { providerId };
  const back = (n: number) => { let d = today; for (let i = 0; i < n;) { d = addDays(d, -1); if (isWorkingDay(d)) i++; } return d; };
  const campus = await tx.campus.create({ data: { ...at, name: "Main campus", address: "1 Example Road" } });
  const make = async (title: string, qualificationId: string, list: [string, string][]) => {
    const p = await tx.programme.create({ data: { ...at, title, qualificationId, accreditedUntil: addDays(today, 400) } });
    await tx.module.createMany({ data: list.map(([code, t]) => ({ ...at, programmeId: p.id, code, title: t, workplace: code.startsWith("WM") })) });
    return { ...p, modules: await tx.module.findMany({ where: { programmeId: p.id }, orderBy: { code: "asc" } }) };
  };
  const plumbing = await make("Plumbing (sample)", "900001", [["KM-01", "Health, safety and tools"], ["KM-02", "Reading drawings"], ["PM-01", "Cut and join pipes"], ["PM-02", "Install drainage"], ["WM-01", "Work on site"]]);
  const electrical = await make("Electrical (sample)", "900002", [["KM-01", "Electrical safety"], ["PM-01", "Wire a circuit"], ["WM-01", "Work on site"]]);
  const running = back(45), fresh = back(12);
  const groups = await Promise.all([[plumbing.id, "Plumbing Group A", running], [electrical.id, "Electrical Group B", fresh]].map(([programmeId, name, startDate]) => ({ id: crypto.randomUUID(), ...at, programmeId, campusId: campus.id, name, startDate, endDate: addDays(startDate, 365), dueDate: dueDate(startDate) })));
  await tx.group.createMany({ data: groups });
  const [a, b] = groups;
  await tx.groupStaff.createMany({ data: groups.flatMap((g) => ([["FACILITATOR", who.facilitator], ["FACILITATOR", who.me], ["ASSESSOR", who.assessor], ["ASSESSOR", who.me], ["MODERATOR", who.moderator], ["MODERATOR", who.me]] as const).map(([role, userId]) => ({ ...at, groupId: g.id, userId, role }))) });

  const learners = PEOPLE.map(([firstName, lastName, gender, language, equity], i) => ({
    ...blankLearner(), ...at, id: crypto.randomUUID(), firstName, lastName, gender, language, equity, title: gender === "F" ? "Ms" : "Mr", altId: `SAMPLE${String(i + 1).padStart(3, "0")}`, altType: "527",
    birthDate: `${1996 + (i % 9)}-0${1 + (i % 9)}-1${i % 9}`, nationality: "SA", resident: "SA", immigrant: "03", socio: "02", disability: "N", address1: `${i + 1} Example Street`, address2: "Sampleville", address3: "Johannesburg", postalCode: "2001", province: "7", areaCode: "798", cell: "0000000000", email: `learner${i + 1}@example.org`, popi: "Yes", popiDate: fresh,
  }));
  // Three mistakes to fix in the second group.
  learners[9].postalCode = "201"; learners[11].popiDate = ""; learners[12].disability = "01";
  await tx.learner.createMany({ data: learners });
  const start = Date.now() - 86400000;
  const enrolments = learners.map((l, i) => ({ id: crypto.randomUUID(), ...at, learnerId: l.id, groupId: i < 8 ? a.id : b.id, createdAt: new Date(start + i) }));
  await tx.enrolment.createMany({ data: enrolments });

  const sessions: { id: string; providerId: string; groupId: string; moduleId: string; date: string; startTime: string; facilitatorId: string; clientId: string }[] = [], marks: { providerId: string; sessionId: string; enrolmentId: string; status: "PRESENT" | "LATE" | "ABSENT"; signature: string }[] = [];
  const teach = (g: typeof a, mods: { id: string }[], people: typeof enrolments, every: number) => workingDaysFrom(g.startDate, 60).filter((d) => d < today).forEach((date, n, all) => {
    if (n % every) return;
    const s = { id: crypto.randomUUID(), ...at, groupId: g.id, moduleId: mods[Math.floor((n / all.length) * mods.length)].id, date, startTime: "08:00", facilitatorId: who.facilitator, clientId: crypto.randomUUID() };
    sessions.push(s);
    people.forEach((e, i) => {
      const last = all.length - n;
      const status = (g === a && i === 3 && last <= 7) || (g === a && i === 5 && n % 4 === 0) || (n * 7 + i * 5) % 23 === 0 ? "ABSENT" : (n + i * 3) % 13 === 0 ? "LATE" : "PRESENT";
      marks.push({ ...at, sessionId: s.id, enrolmentId: e.id, status, signature: status === "ABSENT" ? "" : SQUIGGLES[i % SQUIGGLES.length] });
    });
  });
  teach(a, plumbing.modules.slice(0, 4), enrolments.slice(0, 8), 2); teach(b, electrical.modules.slice(0, 2), enrolments.slice(8), 2);
  await tx.registerSession.createMany({ data: sessions }); await tx.attendanceMark.createMany({ data: marks });

  const when = (n: number) => back(n);
  await tx.moduleResult.createMany({ data: enrolments.slice(0, 8).flatMap((e, i) => [0, 1, 2].filter((m) => m < 2 || i < 5).map((m) => {
    const outcome = (i === 5 && m === 1) || (i === 2 && m === 2) ? "NOT_YET_COMPETENT" as const : "COMPETENT" as const, done = m === 0 || (m === 1 && i < 6);
    return { ...at, enrolmentId: e.id, moduleId: plumbing.modules[m].id, attempt: 1, outcome, assessedOn: when(30 - m * 12), assessorId: who.assessor, ...(done ? { moderatorId: who.moderator, moderatedOn: when(28 - m * 12), upheld: true } : {}) };
  })) });
  const site = plumbing.modules.find((m) => m.workplace)!, tasks = ["Replaced a leaking tap", "Helped fit a geyser", "Cleared a blocked drain", "Measured and cut copper pipe"];
  await tx.logbookEntry.createMany({ data: enrolments.slice(0, 6).flatMap((e, i) => [0, 1, 2].map((n) => ({ ...at, enrolmentId: e.id, moduleId: site.id, date: when(9 - n * 3), task: tasks[(i + n) % tasks.length], hours: 6 + (n % 2), ...(n < 2 ? { status: "SIGNED" as const, mentorName: "Sample Mentor", signature: SQUIGGLES[(i + 1) % SQUIGGLES.length], signedAt: new Date() } : {}) }))) });

  const pdf = await saveFile(tx, providerId, "Sample document.pdf", "application/pdf", await tinyPdf("Sample document", "This page is a sample. Replace it with your own document."));
  const doc = (type: string, x: { groupId?: string; learnerId?: string; expiresOn?: string } = {}) => ({ ...at, type, fileId: pdf, uploadedById: who.facilitator, ...x });
  await tx.evidence.createMany({ data: [
    doc("OHS_REPORT", { expiresOn: addDays(today, 24) }), doc("FACILITATORS"), doc("ASSESSMENT_STRATEGY"), doc("MINUTES"),
    ...["TIMETABLE", "LESSON_PLANS", "ORIENTATION", "ENROLMENT_PROOF"].map((t) => doc(t, { groupId: a.id })), doc("TIMETABLE", { groupId: b.id }),
    ...learners.slice(0, 8).flatMap((l, i) => DOCS.filter((d) => d.scope === "learner").slice(0, i === 6 ? 1 : 3).map((d) => doc(d.type, { learnerId: l.id }))),
  ] });
  const info = { sdpCode: "SAMPLE", qualificationId: plumbing.qualificationId, startDate: a.startDate, endDate: a.endDate, accreditedUntil: "" }, rows = learners.slice(0, 8).map((l) => rowFor(l, info, today));
  const fileId = await saveFile(tx, providerId, "CHECKING COPY Sample Academy.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", await buildEnrolmentFile(rows));
  await tx.submission.create({ data: { ...at, groupId: a.id, version: 1, status: "ACCEPTED", ruleSetVersion: RULES, usedTemplate: false, learnerCount: 8, snapshot: rows, fileId, sentOn: when(35), repliedOn: when(30) } });
  await tx.auditEvent.create({ data: { ...at, userId: who.me, who: "ProviderReady", action: "Made the sample academy" } });
}
