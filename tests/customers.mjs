// The page for the people who run ProviderReady: customers, payments, pausing. Local test copy only, needs TEST_DB (database owner).
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import pg from "pg";
import { chromium } from "playwright-core";
const URL_ = process.env.APP_URL ?? "http://localhost:3200", OUT = process.env.OUT ?? "/tmp/pr-customers";
if (!/localhost/.test(URL_)) throw new Error("Run this only against a local test copy");
mkdirSync(OUT, { recursive: true });
const PASS = "a-long-test-password", problems = [], tag = Date.now(), db = new pg.Client({ connectionString: process.env.TEST_DB }); await db.connect();
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] }); let n = 0;
async function person(name, provider) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { "x-forwarded-for": `10.3.0.${++n}` } }), p = await c.newPage(); p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => problems.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/status of (40[0-9]|429)/.test(m.text())) problems.push(m.text()); });
  const email = `c${n}-${tag}@example.org`; await p.goto(`${URL_}/sign-up`); await p.fill("[name=name]", name); await p.fill("[name=email]", email); await p.fill("[name=password]", PASS); await p.check("[name=agree]"); await p.click("button.main"); await p.waitForURL("**/setup");
  await p.fill("[name=name]", provider); await p.fill("[name=number]", "C-1"); await p.getByRole("button", { name: "Add provider" }).click(); await p.getByText(`Set up ${provider}`).waitFor(); return { c, p, email };
}
const snap = async (p, name) => { await p.waitForLoadState("networkidle"); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(o <= 1, `${name} is ${o}px too wide`); await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: true }); };
const A = `Alpha College ${tag}`, [boss, one] = [await person("Boss", `Boss College ${tag}`), await person("Alpha Owner", A)], hidden = async (r) => { if (r.status() !== 404) assert.ok((await r.text()).includes("NEXT_HTTP_ERROR_FALLBACK;404")); };
await hidden(await boss.c.request.get(`${URL_}/customers`)); await boss.p.goto(`${URL_}/more`); assert.equal(await boss.p.getByText("Your customers").count(), 0);
await db.query('INSERT INTO "PlatformAdmin" SELECT "id" FROM "User" WHERE "email" = $1', [boss.email]);
await boss.p.goto(`${URL_}/more`); await boss.p.getByRole("link", { name: "Open customers" }).click(); await boss.p.getByRole("heading", { name: "Customers", exact: true }).waitFor(); await snap(boss.p, "list");
const p = boss.p; await p.fill("[name=q]", A.slice(0, 25)); await p.fill("[name=q]", one.email); await p.getByRole("button", { name: "Find" }).click(); await p.waitForURL(/q=/); assert.equal(await p.locator(".list > li").count(), 1); await p.getByRole("link", { name: A }).click(); await p.getByText("Record a payment").waitFor(); const path = new URL(p.url()).pathname;
await hidden(await one.c.request.get(URL_ + path)); await hidden(await one.c.request.get(`${URL_}/customers`)); console.log("ok only the platform admin sees customers");
const f = (name) => p.locator("form", { has: p.getByRole("button", { name, exact: true }) });
const day = (k) => new Date(Date.now() + 2 * 3600e3 + k * 864e5).toISOString().slice(0, 10);
const det = f("Save details"); await det.locator("[name=price]").fill("1799"); await det.locator("[name=trialEnds]").fill(day(3)); await det.locator("[name=contactName]").fill("Nomsa"); await det.locator("[name=phone]").fill("082 123 4567"); await det.locator("[name=notes]").fill("Secret note"); await det.getByRole("button").click(); await det.locator(".ok").waitFor();
assert.equal(await p.getByRole("link", { name: "Message on WhatsApp" }).getAttribute("href"), "https://wa.me/27821234567"); await p.getByText("Trial until").waitFor();
await one.p.goto(URL_); await one.p.getByText("Your free trial ends on").waitFor(); assert.ok(!(await one.p.content()).includes("Secret note")); console.log("ok details saved, trial notice shown to the provider");
const pay = f("Save payment"); assert.equal(await pay.locator("[name=amount]").inputValue(), "1799"); await pay.locator("[name=reference]").fill("EFT 1"); await pay.getByRole("button").click(); await pay.locator(".ok").waitFor(); await p.locator(".tag.good", { hasText: "Paid until" }).waitFor(); await p.getByText("EFT 1").waitFor(); await snap(p, "customer"); await one.p.goto(URL_); assert.equal(await one.p.getByText("Your free trial").count(), 0); console.log("ok payment makes the customer active");
// Pause
await p.getByRole("button", { name: "Pause access" }).click(); await p.getByRole("button", { name: "Yes, pause access" }).click(); await p.getByText("Their staff can’t work in the app").waitFor();
await one.p.goto(`${URL_}/groups`); await one.p.waitForURL("**/paused"); await snap(one.p, "paused"); assert.equal((await one.c.request.get(`${URL_}/api/monitoring?as=pdf`, { maxRedirects: 0 })).status(), 307); assert.equal((await one.c.request.get(`${URL_}/api/export`)).status(), 200);
const id = crypto.randomUUID(), own = (await db.query('SELECT "providerId" FROM "Customer" WHERE "name" = $1', [A])).rows[0].providerId, reg = await one.c.request.post(`${URL_}/api/registers`, { data: { providerId: own, clientId: id, groupId: id, moduleId: id, date: day(0), startTime: "08:00", marks: [{ enrolmentId: id, status: "ABSENT", signature: "" }] } }); assert.equal(reg.status(), 403); assert.match(await reg.text(), /paused/);
await p.getByRole("button", { name: "Turn access on again" }).click(); await p.getByText("Their staff can use the app").waitFor(); await one.p.goto(URL_); await one.p.getByText(`Set up ${A}`).waitFor(); await one.p.goto(`${URL_}/settings?tab=history`); await one.p.getByText("Paused this provider’s access").waitFor(); console.log("ok pausing stops work but not the download, and can be undone");
await p.goto(URL_ + "/customers"); await p.getByText("R1 799").first().waitFor(); await p.goto(URL_ + path); await p.getByRole("button", { name: "Delete", exact: true }).click(); await p.getByRole("button", { name: "Yes, delete" }).click(); await p.locator(".tag", { hasText: "Payment due" }).waitFor(); console.log("ok wrong payment can be deleted");
await pay.locator("[name=amount]").fill("1799"); await pay.getByRole("button").click(); await p.locator(".tag.good").waitFor();
// The provider deletes itself: payments stay, contact details go
await one.p.goto(`${URL_}/settings?tab=provider`); await one.p.locator("summary", { hasText: `Delete ${A}` }).click(); const del = one.p.locator("form", { has: one.p.getByRole("button", { name: "Delete everything" }) }); await del.locator("[name=name]").fill(A); await del.locator("[name=password]").fill(PASS); await del.getByRole("button").click(); await del.getByRole("button", { name: "Yes, delete everything" }).click(); await one.p.waitForURL("**/setup");
const kept = (await db.query('SELECT * FROM "Customer" WHERE "name" = $1', [A])).rows[0]; assert.deepEqual([kept.status, kept.providerId, kept.phone, kept.notes, kept.contactName], ["ENDED", null, "", "", ""]); await p.goto(URL_ + path); await p.getByText("This provider deleted its records").waitFor(); await p.getByText("R1 799").waitFor(); console.log("ok a deleted provider leaves only its name and payments");
// The database refuses even if the app forgot to check
await db.query("BEGIN"); await db.query("SET LOCAL ROLE providerready_app"); await db.query("SELECT set_config('app.admin_user', (SELECT \"id\"::text FROM \"User\" WHERE \"email\" = $1), true)", [one.email]); assert.equal((await db.query('SELECT * FROM "Customer"')).rowCount, 0); assert.equal((await db.query('SELECT * FROM "Payment"')).rowCount, 0); assert.equal((await db.query('SELECT * FROM customer_usage((SELECT "id" FROM "User" WHERE "email" = $1))', [one.email])).rowCount, 0); await assert.rejects(db.query('INSERT INTO "PlatformAdmin" SELECT "id" FROM "User" WHERE "email" = $1', [one.email])); await db.query("ROLLBACK"); console.log("ok the database itself refuses everyone else");
await p.setViewportSize({ width: 1280, height: 850 }); await p.goto(URL_ + "/customers"); await snap(p, "wide");
assert.deepEqual(problems, []); console.log("Customers test passed, with no browser errors."); await db.end(); await b.close();
