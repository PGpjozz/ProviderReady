// Walks through the whole app in a real browser against a running copy with an EMPTY TEST database.
// APP_URL=http://localhost:3200 CHROME=/usr/bin/google-chrome node tests/browser.mjs
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import ExcelJS from "exceljs";
import { unzipSync } from "fflate";
import { chromium } from "playwright-core";

const URL_ = process.env.APP_URL ?? "http://localhost:3200", OUT = process.env.OUT ?? "/tmp/pr-test";
if (!/localhost/.test(URL_)) throw new Error("Run this only against a local test copy");
mkdirSync(OUT, { recursive: true });
const day = (n) => new Date(Date.now() + 2 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const sid = (first12) => { for (let i = 0; i < 10; i++) { const id = first12 + i; let s = 0; for (let k = 0; k < 13; k++) { let n = +id[12 - k]; if (k % 2) { n *= 2; if (n > 9) n -= 9; } s += n; } if (s % 10 === 0) return id; } };
const PASS = "a-long-test-password", ID1 = sid("050101001208"), ID2 = sid("990615500008");
const col = (n) => (n > 26 ? String.fromCharCode(64 + Math.floor((n - 1) / 26)) : "") + String.fromCharCode(65 + ((n - 1) % 26));
let steps = 0, people = 0;
const ok = (m) => console.log(`ok ${++steps} ${m}`);

const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const problems = [];
async function person(name, email, next = "/") {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, extraHTTPHeaders: { "x-forwarded-for": `10.0.0.${++people}` } }), p = await c.newPage();
  p.setDefaultTimeout(7000);
  p.on("pageerror", (e) => problems.push(`${name}: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error" && !/ERR_INTERNET_DISCONNECTED|status of (40[0-9]|429)/.test(m.text())) problems.push(`${name}: ${m.text()}`); });
  await p.goto(`${URL_}/sign-up?next=${encodeURIComponent(next)}`);
  await p.fill("[name=name]", name); await p.fill("[name=email]", email); await p.fill("[name=password]", PASS); await p.check("[name=agree]");
  await p.click("button.main"); await p.waitForURL((u) => !u.pathname.startsWith("/sign-up"));
 
  return { c, p, get: (path, o) => c.request.get(URL_ + path, { maxRedirects: 0, ...o }) };
}
const form = (p, button) => p.locator("form", { has: p.getByRole("button", { name: button, exact: true }) }).first();
async function submit(p, button, values = {}, scope) {
  const f = scope ?? form(p, button);
  for (const [k, v] of Object.entries(values)) { const el = f.locator(`[name="${k}"]`); if (v?.file) await el.setInputFiles(v.file); else if (typeof v === "boolean") await el.setChecked(v); else if ((await el.evaluate((e) => e.tagName)) === "SELECT") await el.selectOption(v); else await el.fill(v); }
  await f.getByRole("button", { name: button, exact: true }).click();
  return f;
}
const saved = async (p, button, values, scope) => { const f = await submit(p, button, values, scope); await f.locator(".ok").waitFor(); };
const refused = async (p, button, values, scope) => { const f = await submit(p, button, values, scope); await f.locator(".err[role=alert]").waitFor(); return f.locator(".err[role=alert]").innerText(); };
// Pages stream, so a refused page may have status 200. What counts is that it shows the "not here" page and nothing else.
const denied = async (res, what = "", secret = /Dlamini|emakonde|SDP001/) => { if (res.status() === 404) return; const t = await res.text(); assert.ok(t.includes("NEXT_HTTP_ERROR_FALLBACK;404") && !secret.test(t), `${what} was not refused`); };
const wide = async (p, where) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(o <= 1, `${where} is ${o}px too wide`); };
async function sign(p, scope) { const box = await scope.locator("canvas").boundingBox(); await p.mouse.move(box.x + 30, box.y + 40); await p.mouse.down(); await p.mouse.move(box.x + 90, box.y + 70); await p.mouse.move(box.x + 160, box.y + 30); await p.mouse.up(); }

// Test files
const book = new ExcelJS.Workbook(), ws = book.addWorksheet("Learner Enrolment"); ws.getCell("A1").value = "TEST TEMPLATE, not the QCTO's own";
for (let i = 1; i <= 43; i++) { ws.getCell(`${col(i)}2`).value = i === 3 ? "National Id" : `Heading ${i}`; ws.getCell(`${col(i)}3`).value = "sample"; }
await book.xlsx.writeFile(`${OUT}/template.xlsx`);
const wrong = new ExcelJS.Workbook(); wrong.addWorksheet("x").getCell("A1").value = "nothing"; await wrong.xlsx.writeFile(`${OUT}/wrong.xlsx`);
const imp = new ExcelJS.Workbook(), is = imp.addWorksheet("Learners");
is.addRow(["First Name", "Surname", "Title", "ID Number", "DOB", "Gender", "Race", "Nationality", "Home Language", "Citizenship", "Immigrant status", "Employment status", "Disability", "Address", "Suburb", "City", "Postal Code", "Province", "Cell", "Email", "POPIA consent", "POPIA consent date"]);
const line = (f, l, id, dob, g, code) => [f, l, "Ms", id, dob, g, "African", "South African", "Tshivenda", "Citizen", "SA citizen", "Unemployed", "No", "12 Test Street", "Westdene", "Johannesburg", code, "Gauteng", 821234567, `${id}@example.org`, "Yes", "01/12/2026"];
is.addRow(line("Ṱhilivhali", "Ṋemakonde", Number(ID1), new Date("2005-01-01T00:00:00Z"), "Female", 157));
is.addRow(line("Sipho", "Dlamini", ID2, "15/06/1999", "Female", 2092)); // The gender does not match the ID number
await imp.xlsx.writeFile(`${OUT}/learners.xlsx`);
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"); writeFileSync(`${OUT}/photo.png`, png);
writeFileSync(`${OUT}/doc.pdf`, "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"); writeFileSync(`${OUT}/bad.pdf`, "<html>not a pdf</html>");

// Owner
const owner = await person("Olive Owner", "owner@example.org"), o = owner.p;
await o.waitForURL("**/setup"); await submit(o, "Add provider", { name: "Test Training Pty Ltd", number: "ACC-1", sdp: "SDP001" }); await o.waitForURL((u) => u.pathname !== "/setup"); ok("owner signs up and adds a provider");
await o.goto(`${URL_}/settings`); await wide(o, "settings");
await submit(o, "Add qualification", { title: "Test Qualification", code: "123456" }); await o.getByText("SAQA ID 123456").first().waitFor();
await o.getByText("Add one module").click(); const addMod = form(o, "Add module");
await saved(o, "Add module", { code: "KM-01", title: "Knowledge" }, addMod); await o.getByText("KM-01 Knowledge").first().waitFor();
await saved(o, "Add module", { code: "WM-01", title: "Workplace", workplace: true }); await submit(o, "Add these modules", { list: "KM-01 Knowledge\nKM-09, Extra module, NQF Level 3\nno code here" }); await o.getByText("1 added. 1 were already on the list.").waitFor(); await o.getByText("KM-09 Extra module").click(); const extra = o.locator("li", { hasText: "KM-09" }); await extra.getByRole("button", { name: "Delete" }).click(); await extra.getByRole("button", { name: "Yes, delete" }).click(); await extra.waitFor({ state: "detached" }); ok("qualification and modules, one at a time and pasted"); await o.goto(`${URL_}/settings?tab=template`);
assert.match(await refused(o, "Upload template", { file: { file: `${OUT}/wrong.xlsx` } }), /./); await submit(o, "Upload template", { file: { file: `${OUT}/template.xlsx` } }); await o.getByRole("button", { name: "Replace template" }).waitFor(); ok("wrong template is refused, right one is kept");
const links = {};
for (const [name, role] of [["Fikile Facilitator", "FACILITATOR"], ["Anna Assessor", "ASSESSOR"], ["Musa Moderator", "MODERATOR"]]) {
  await o.goto(`${URL_}/settings?tab=staff`); await o.getByText("Invite someone").click(); await submit(o, "Make an invitation", { name, role }); links[role] = new URL((await o.locator(".share .small").innerText()).trim()).pathname;
}
ok("three invitations");
const join = async (name, email, role) => { const x = await person(name, email, links[role]); await submit(x.p, "Accept invitation"); await x.p.waitForURL((u) => !u.pathname.startsWith("/invite")); return x; };
const fac = await join("Fikile Facilitator", "fac@example.org", "FACILITATOR"), ass = await join("Anna Assessor", "ass@example.org", "ASSESSOR"), mod = await join("Musa Moderator", "mod@example.org", "MODERATOR");
await o.goto(URL_ + links.ASSESSOR); await o.getByText("no longer works").first().waitFor(); ok("staff join, and a used invitation stops working");

await o.goto(`${URL_}/groups`); await submit(o, "Add group", { name: "Group One", start: day(-20) }); await o.waitForURL(/groups\/[0-9a-f-]{36}/);
const G = `/groups/${o.url().match(/groups\/([0-9a-f-]{36})/)[1]}`; ok("group created");
await denied(await fac.get(G), G); ok("staff can't open a group before they are assigned");
for (const n of ["Fikile Facilitator, facilitator", "Anna Assessor, assessor", "Musa Moderator, moderator"]) { await o.goto(`${URL_}${G}/settings`); const f = form(o, "Assign"); await f.locator("select").selectOption({ label: n }); await f.getByRole("button", { name: "Assign" }).click(); await o.locator("section").first().getByRole("listitem").filter({ hasText: n.split(",")[0] }).waitFor(); }
ok("staff assigned");

// Import and QCTO file
await o.goto(`${URL_}${G}/import`); await o.setInputFiles("input[type=file]", `${OUT}/learners.xlsx`); await o.getByText("2 learners found").first().waitFor(); await wide(o, "import");
const preview = await o.locator("section").last().innerText(); assert.match(preview, /1 have no problems/); await o.screenshot({ path: `${OUT}/import.png`, fullPage: true });
await o.getByRole("button", { name: "Import 2 learners" }).click(); await o.locator(".ok").waitFor(); ok("spreadsheet import finds the ID and gender mismatch");
await o.goto(`${URL_}${G}/enrolment`); await wide(o, "enrolment"); await o.getByText("Fix 1 problem to get the file").first().waitFor(); await o.screenshot({ path: `${OUT}/enrolment.png`, fullPage: true });
await o.locator(".fix form select[name=value]").first().selectOption("M"); await o.locator(".fix form button").first().click(); await o.getByText("Every check passes").first().waitFor(); ok("problem fixed on the page");
await submit(o, "Build the file"); await o.getByText("Version 1 is ready").first().waitFor();
const file1 = await o.locator("a", { hasText: "Download" }).first().getAttribute("href");
const res = await owner.get(file1); assert.match(res.headers()["content-disposition"], /LEISA\d{8}-Test%20Training%20Pty%20Ltd\.xlsx/);
const back = new ExcelJS.Workbook(); await back.xlsx.load(await res.body()); const s = back.worksheets[0];
assert.equal(s.getCell("C2").value, "National Id"); assert.equal(s.getCell("A1").value, "TEST TEMPLATE, not the QCTO's own");
assert.equal(s.getCell("C3").value, ID1); assert.equal(s.getCell("Z3").value, "0157"); assert.equal(s.getCell("AC3").value, "0821234567"); assert.equal(s.getCell("S3").value, "20050101"); assert.equal(s.getCell("H3").value, "Tsh"); assert.equal(s.getCell("P3").value, "Ṱhilivhali"); assert.equal(s.getCell("A5").value, null);
ok("QCTO file keeps headings, leading zeros and Tshivenda letters");
await submit(o, "I sent it"); await o.getByText("Waiting for the QCTO").first().waitFor(); await submit(o, "It was rejected", { note: "Wrong SDP code" }); await o.getByText("The QCTO rejected version 1").first().waitFor();
await submit(o, "Build a new version"); await o.getByText("Version 2 is ready").first().waitFor(); await submit(o, "I sent it"); await o.getByText("Waiting for the QCTO").first().waitFor(); await submit(o, "It was accepted"); await o.getByText("The QCTO accepted this file").first().waitFor(); ok("sent, rejected, rebuilt, sent and accepted");
const learnerHref = await o.goto(`${URL_}${G}`).then(() => o.locator(`a[href*="/learners/"]:not([href$=new])`).first().getAttribute("href"));
await o.goto(URL_ + learnerHref); assert.ok(!(await o.content()).includes(ID1)); await o.goto(`${URL_}${learnerHref}?show=id`); assert.ok((await o.content()).includes(ID1)); await o.goto(`${URL_}/settings?tab=history`); assert.match(await o.locator("section").last().innerText(), /ID number/i); ok("ID number is hidden until shown, and showing it is recorded");
await o.goto(URL_ + learnerHref); await o.locator("#ID_COPY summary, li[id] summary").first().click(); const up = o.locator("li[id] form").filter({ has: o.locator("input[type=file]") }).first();
await refused(o, "Upload", { file: { file: `${OUT}/bad.pdf` } }, up); await saved(o, "Upload", { file: { file: `${OUT}/doc.pdf` } }, up); await o.reload(); const learnerDoc = await o.locator('a[href^="/api/files/"]').first().getAttribute("href"); ok("fake PDF is refused, real one is stored");

// Facilitator: registers offline, logbook
const f = fac.p; await f.goto(URL_ + G); await f.waitForURL("**/registers"); await f.getByText("No registers yet").waitFor(); assert.ok(!(await f.content()).includes(ID1)); await wide(f, "group");
await denied(await fac.get(learnerHref), learnerHref); await denied(await fac.get(`${G}/enrolment`), `${G}/enrolment`); await denied(await fac.get("/settings"), "/settings"); await denied(await fac.get(learnerDoc), learnerDoc); await denied(await fac.get(file1), file1); await denied(await fac.get("/api/export"), "/api/export"); await denied(await fac.get("/api/monitoring"), "/api/monitoring"); ok("facilitator can't open personal details, the QCTO file, settings or exports");
const take = async () => { for (const n of ["Ṱhilivhali Ṋemakonde"]) { await f.locator("li", { hasText: n }).getByRole("button", { name: "Sign" }).click(); const d = f.locator("dialog"); await d.waitFor(); await sign(f, d); await d.getByRole("button", { name: "Save signature" }).click(); assert.ok(await f.locator("img.sig").first().evaluate((i) => i.naturalWidth > 100)); } await f.getByRole("group", { name: "Attendance for Sipho Dlamini" }).getByRole("button", { name: "Absent" }).click(); };
await f.goto(`${URL_}${G}/registers/new`); await wide(f, "register"); assert.ok(await f.getByRole("button", { name: "Lock register" }).isDisabled()); await take(); await f.reload(); await f.getByText("Everyone has signed").first().waitFor(); await f.screenshot({ path: `${OUT}/register.png`, fullPage: true }); ok("half-done register survives a refresh");
await fac.c.setOffline(true); await f.getByRole("button", { name: "Lock register" }).click(); await f.getByText("is saved on this phone").first().waitFor(); await fac.c.setOffline(false); await f.evaluate(() => dispatchEvent(new Event("online"))); await f.getByText("is saved on this phone").waitFor({ state: "detached" }).catch(async (e) => { throw new Error(await f.locator(".notice").innerText()); }); await f.goto(`${URL_}${G}/registers`); await f.getByText("1 of 2 attended").first().waitFor(); ok("register locked offline sends when signal returns");
await f.goto(`${URL_}${G}/registers/new`); await take(); await f.getByRole("button", { name: "Lock register" }).click(); await f.getByText("already saved").first().waitFor(); await f.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("pr-queue")).forEach((k) => localStorage.removeItem(k))); ok("a second register for the same slot is refused");
await f.goto(`${URL_}${G}/registers`); await f.locator('a[href*="/registers/"]:not([href$=new])').first().click(); await f.getByText("Locked").first().waitFor(); await f.getByText("Correct this").nth(1).click(); await submit(f, "Save correction", { status: "LATE", reason: "Arrived at nine" }, f.locator("details[open] form")); await f.getByText("Arrived at nine").first().waitFor(); await f.screenshot({ path: `${OUT}/register-view.png`, fullPage: true }); ok("correction needs a reason and is recorded");
await f.goto(`${URL_}${G}/logbook`); await wide(f, "logbook"); await saved(f, "Add entry", { hours: "7.5", task: "Repaired a pump", file: { file: `${OUT}/photo.png` } }); await saved(f, "Add entry", { hours: "2", task: "Wrong entry" }); await f.reload();
const bad = f.locator("li", { hasText: "Wrong entry" }).last(); await bad.getByRole("button", { name: "Delete" }).click(); await bad.getByRole("button", { name: "Yes, delete" }).click(); await bad.waitFor({ state: "detached" });
await f.getByText("Get 1 entry signed").click(); await submit(f, "Make a signing link", { mentor: "Mentor Mbeki" }); const link = new URL((await f.locator(".share .small").innerText()).trim()).pathname;
const mc = await b.newContext({ viewport: { width: 390, height: 844 } }), m = await mc.newPage(); await m.goto(URL_ + link); await m.getByText("Repaired a pump").first().waitFor(); await wide(m, "mentor"); const photo = await m.getByText("See the photo").getAttribute("href"); assert.equal((await mc.request.get(URL_ + photo)).status(), 200); assert.notEqual((await mc.request.get(URL_ + learnerDoc + "?t=" + link.split("/").pop())).status(), 200);
await sign(m, m); await m.screenshot({ path: `${OUT}/mentor.png`, fullPage: true }); await m.getByRole("button", { name: "Sign all entries" }).click(); await m.locator(".ok, h1:has-text('Nothing to sign')").first().waitFor(); await m.goto(URL_ + link); await m.getByText("Nothing to sign here").first().waitFor(); assert.equal((await mc.request.get(URL_ + photo)).status(), 404); await f.reload(); await f.getByText("7.5 signed hours").first().waitFor(); ok("mentor signs without an account, then the link stops working");

// Results
const a = ass.p; await a.goto(`${URL_}${G}/results`); await wide(a, "results");
const rf = form(a, "Save results"), sel = rf.locator('select[name^="r-"]'); await sel.nth(0).selectOption("COMPETENT"); await sel.nth(1).selectOption("NOT_YET_COMPETENT"); await rf.getByRole("button", { name: "Save results" }).click(); await a.getByText("Assessed by").first().waitFor(); assert.equal(await a.getByRole("button", { name: "I agree" }).count(), 0); await denied(await ass.get(`${G}/registers`), `${G}/registers`); ok("assessor records results but can't moderate them or open registers");
const q = mod.p; await q.goto(`${URL_}${G}/results`); assert.equal(await q.getByRole("button", { name: "Save results" }).count(), 0); await q.getByRole("button", { name: "I agree" }).first().click(); await q.waitForFunction(() => [...document.querySelectorAll("summary")].filter((x) => x.textContent === "I don’t agree").length === 1); await q.getByText("I don’t agree").click(); await submit(q, "Send back", { note: "Evidence missing" }); await q.getByText("Evidence missing").first().waitFor(); await q.screenshot({ path: `${OUT}/results.png`, fullPage: true }); ok("moderator agrees with one and sends one back");
await a.reload(); assert.equal(await form(a, "Save results").locator('select[name^="r-"]').count(), 1); ok("only the learner who needs another attempt is listed");

// Monitoring file
await o.goto(`${URL_}/evidence`); await wide(o, "monitoring file"); await o.screenshot({ path: `${OUT}/evidence.png`, fullPage: true });
const pdf = await owner.get("/api/monitoring?as=pdf"); assert.equal(pdf.status(), 200); writeFileSync(`${OUT}/monitoring.pdf`, await pdf.body());
const zip = unzipSync(new Uint8Array(await (await owner.get("/api/monitoring?as=zip")).body())), names = Object.keys(zip); assert.ok(names.some((n) => n.startsWith("Learners/")) && names.some((n) => n.includes("Enrolment files/Version 2"))); 
const all = unzipSync(new Uint8Array(await (await owner.get("/api/export")).body())); assert.equal(JSON.parse(Buffer.from(all["learners.json"]).toString()).length, 2); assert.ok(!Buffer.concat(Object.values(all).map((x) => Buffer.from(x))).includes("password")); const sheet = new ExcelJS.Workbook(), rep = await owner.get("/api/reports/group/" + G.split("/")[2]); await sheet.xlsx.load(await rep.body()); assert.equal(sheet.worksheets[0].getCell("A2").value, "Ṱhilivhali Ṋemakonde"); assert.equal(sheet.worksheets[0].getCell("B2").value, 100); await o.goto(`${URL_}${G}/progress`); const reportHref = await o.locator('a[href^="/api/reports/learner/"]').first().getAttribute("href"), report = await owner.get(reportHref); assert.equal(report.status(), 200); writeFileSync(`${OUT}/report.pdf`, await report.body()); assert.equal((await ass.get(reportHref)).status(), 200); const ics = await (await owner.get("/api/calendar")).text(); assert.match(ics, /SUMMARY:Training ends: Group One/); ok("monitoring PDF, ZIP, full export, progress reports and calendar file");
for (const path of ["/", "/groups", G, `${G}/documents`, `${G}/progress`, "/learners", "/calendar", "/more", learnerHref, "/settings?tab=staff", "/settings?tab=provider"]) { await o.goto(URL_ + path); await wide(o, path); } await o.goto(URL_); await o.screenshot({ path: `${OUT}/home.png`, fullPage: true });

// Another provider, and nobody
const other = await person("Rival Owner", "rival@example.org"); await submit(other.p, "Add provider", { name: "Rival College", number: "R-1" }); await other.p.waitForURL((u) => u.pathname !== "/setup");
await other.c.addCookies([{ name: "pr_provider", value: JSON.parse(Buffer.from(all["provider.json"]).toString())[0].id, url: URL_ }]);
for (const path of [G, `${G}/enrolment`, `${G}/registers`, `${G}/results`, `${G}/settings`, learnerHref, learnerDoc, file1, reportHref, "/api/reports/group/" + G.split("/")[2], `${G}/progress`]) await denied(await other.get(path), path, /Group One|Dlamini|emakonde|SDP001/);
const enemy = unzipSync(new Uint8Array(await (await other.get("/api/export")).body())); assert.equal(JSON.parse(Buffer.from(enemy["learners.json"]).toString()).length, 0); assert.equal(JSON.parse(Buffer.from(enemy["staff.json"]).toString()).length, 1);
const attack = await other.c.request.post(`${URL_}/api/registers`, { data: { providerId: JSON.parse(Buffer.from(enemy["provider.json"]).toString())[0].id, clientId: crypto.randomUUID(), groupId: G.split("/")[2], moduleId: crypto.randomUUID(), date: day(0), startTime: "08:00", marks: [{ enrolmentId: crypto.randomUUID(), status: "ABSENT", signature: "" }] } }); assert.equal(attack.status(), 403); ok("another provider sees nothing, even with a forged cookie");
const nobody = await b.newContext(); for (const [path, want] of [["/", 307], [G, 307], [file1, 401], ["/api/export", 401], ["/api/monitoring", 401], ["/api/daily", 401]]) assert.equal((await nobody.request.get(URL_ + path, { maxRedirects: 0 })).status(), want, path); assert.equal((await nobody.request.post(`${URL_}/api/registers`, { data: {} })).status(), 401); ok("signed-out visitors get nothing");
await o.goto(`${URL_}/settings?tab=staff`); const rm = o.locator("#staff li", { hasText: "Fikile" }); await rm.getByRole("button", { name: "Remove" }).click(); await rm.getByRole("button", { name: "Yes, remove" }).click(); await rm.waitFor({ state: "detached" }); { const x = await fac.get(G); if (x.status() === 200) await denied(x, G, /Group One|Dlamini/); }; ok("removed staff lose access at once");
await o.goto(URL_ + "/more"); await o.locator("main").getByRole("button", { name: "Sign out" }).last().click(); await o.waitForURL("**/sign-in"); await o.fill("[name=email]", "owner@example.org"); await o.fill("[name=password]", "wrong-password-1"); await o.click("button.main"); await o.locator(".err").waitFor(); await o.fill("[name=password]", PASS); await o.click("button.main"); await o.waitForURL(URL_ + "/"); ok("sign out, wrong password, sign in");
assert.deepEqual(problems, []); console.log(`All ${steps} steps passed, with no browser errors.`);
await b.close();
