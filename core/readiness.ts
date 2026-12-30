// The monitoring checklist, based on the QCTO's monitoring of curriculum implementation. Pure functions.
export type DocType = { type: string; name: string; hint: string; scope: "provider" | "group" | "learner"; expires?: boolean; optional?: boolean };
export const DOCS: DocType[] = [
  { type: "OHS_REPORT", name: "Health and safety report", hint: "A valid report for each training venue", scope: "provider", expires: true },
  { type: "FACILITATORS", name: "Facilitator list", hint: "Current staff with qualifications, and any changes", scope: "provider" },
  { type: "ASSESSMENT_STRATEGY", name: "Internal assessment strategy", hint: "How you assess and moderate", scope: "provider" },
  { type: "SUPPORT", name: "Learner support and special needs", hint: "Your support plan and records", scope: "provider" },
  { type: "MINUTES", name: "Meeting minutes", hint: "Recent staff and learner meetings", scope: "provider" },
  { type: "RECOMMENDATIONS", name: "Earlier recommendations", hint: "What you did about the last visit's findings", scope: "provider", optional: true },
  { type: "TIMETABLE", name: "Timetable", hint: "Shows theory, practical and workplace time", scope: "group" },
  { type: "LESSON_PLANS", name: "Lesson plans", hint: "Match the curriculum for each module", scope: "group" },
  { type: "ASSESSMENT_SCHEDULE", name: "Assessment schedule", hint: "Dates and methods for each module", scope: "group" },
  { type: "ORIENTATION", name: "Learner orientation", hint: "Proof that learners were inducted", scope: "group" },
  { type: "ENROLMENT_PROOF", name: "The QCTO's enrolment reply", hint: "The email or letter that accepted the file", scope: "group" },
  { type: "ENROLMENT_FORM", name: "Signed enrolment form", hint: "Signed and dated by the learner", scope: "learner" },
  { type: "CERTIFIED_ID", name: "Certified ID copy", hint: "ID, passport or permit", scope: "learner" },
  { type: "QUALIFICATIONS", name: "Certified qualifications", hint: "Proof that the entry requirements are met", scope: "learner" },
];
export const docType = (t: string) => DOCS.find((d) => d.type === t);

export type Check = { name: string; done: boolean; note: string; link: string };
export type GroupFacts = {
  id: string; name: string; dueDate: string; started: boolean; late: boolean; submission: "NONE" | "READY" | "SENT" | "ACCEPTED" | "REJECTED";
  learners: { id: string; name: string; docs: string[] }[]; registers: number; lastRegister: string; recentRegister: boolean;
  resultsMissingModeration: number; results: number; unsignedLogbook: number; logbook: number; hasWorkplace: boolean;
};
export type DocFact = { type: string; groupId: string | null; expiresOn: string };

export function providerChecks(docs: DocFact[], today: string, notNeeded: string[]): Check[] {
  return DOCS.filter((d) => d.scope === "provider" && !notNeeded.includes(d.type)).map((d) => {
    const mine = docs.filter((x) => x.type === d.type), valid = mine.filter((x) => !x.expiresOn || x.expiresOn >= today);
    return { name: d.name, done: valid.length > 0, note: valid.length ? "In place" : mine.length ? "Expired. Upload the new one." : d.hint, link: `/evidence#${d.type}` };
  });
}

export function groupChecks(g: GroupFacts, docs: DocFact[], today: string): Check[] {
  const at = `/groups/${g.id}`;
  const out: Check[] = [{
    name: "Enrolment file", done: g.submission === "ACCEPTED", link: `${at}/enrolment`,
    note: { NONE: g.late ? "Late and not sent" : "Not sent yet", READY: "Built but not sent", SENT: "Sent, waiting for the QCTO", ACCEPTED: "Accepted", REJECTED: "Rejected. Send a corrected file." }[g.submission],
  }];
  for (const d of DOCS.filter((x) => x.scope === "group")) {
    const has = docs.some((x) => x.type === d.type && x.groupId === g.id && (!x.expiresOn || x.expiresOn >= today));
    out.push({ name: d.name, done: has, note: has ? "In place" : d.hint, link: `${at}/documents#${d.type}` });
  }
  const need = DOCS.filter((d) => d.scope === "learner");
  const short = g.learners.filter((l) => need.some((d) => !l.docs.includes(d.type))).length;
  out.push({ name: "Learner records", done: g.learners.length > 0 && !short, link: at, note: !g.learners.length ? "No learners yet" : short ? `${short} of ${g.learners.length} learners have documents missing` : "Complete for every learner" });
  if (g.started) {
    out.push({ name: "Registers", done: g.recentRegister, link: `${at}/registers`, note: !g.registers ? "No registers yet" : g.recentRegister ? `${g.registers} saved` : `Last one was ${g.lastRegister}` });
    out.push({ name: "Results", done: g.results > 0 && !g.resultsMissingModeration, link: `${at}/results`, note: !g.results ? "No results recorded yet" : g.resultsMissingModeration ? `${g.resultsMissingModeration} not moderated yet` : `${g.results} recorded and moderated` });
    if (g.hasWorkplace) out.push({ name: "Workplace logbook", done: g.logbook > 0 && !g.unsignedLogbook, link: `${at}/logbook`, note: !g.logbook ? "No entries yet" : g.unsignedLogbook ? `${g.unsignedLogbook} not signed by a mentor` : `${g.logbook} signed` });
  }
  return out;
}
