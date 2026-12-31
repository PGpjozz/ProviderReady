// Terms, two-step sign-in, changing the password, deleting a provider and an account. Local test copy only.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
const URL_ = process.env.APP_URL ?? "http://localhost:3200", OUT = process.env.OUT ?? "/tmp/pr-security";
if (!/localhost/.test(URL_)) throw new Error("Run this only against a local test copy");
mkdirSync(OUT, { recursive: true });
const PASS = "a-long-test-password", NEW = "another-long-password", problems = [];
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
let n = 0;
async function visitor() {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { "x-forwarded-for": `10.2.0.${++n}` } }), p = await c.newPage(); p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => problems.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/status of (40[0-9]|429)/.test(m.text())) problems.push(m.text()); });
  return { c, p };
}
const snap = async (p, name) => { await p.waitForLoadState("networkidle"); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(o <= 1, `${name} is ${o}px too wide`); await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: true }); };
const totp = (key, step = 0) => { let bits = ""; for (const ch of key.replace(/=+$/, "")) bits += "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(ch).toString(2).padStart(5, "0"); const raw = Buffer.from(bits.match(/.{8}/g).map((x) => parseInt(x, 2))), t = Buffer.alloc(8); t.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + step)); const h = createHmac("sha1", raw).update(t).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0"); };
const join = async (p, name, email, next = "/") => { await p.goto(`${URL_}/sign-up?next=${encodeURIComponent(next)}`); await p.fill("[name=name]", name); await p.fill("[name=email]", email); await p.fill("[name=password]", PASS); await p.check("[name=agree]"); await p.click("button.main"); await p.waitForURL((u) => !u.pathname.startsWith("/sign-up")); };
const signIn = async (p, email, password) => { await p.goto(`${URL_}/sign-in`); await p.fill("[name=email]", email); await p.fill("[name=password]", password); await p.click("button.main"); };
const provider = async (p, name) => { await p.goto(`${URL_}/setup`); await p.fill("[name=name]", name); await p.fill("[name=number]", "S-1"); await p.getByRole("button", { name: "Add provider" }).click(); await p.getByText(`Set up ${name}`).waitFor(); };
const tag = Date.now(), mail = (x) => `${x}${tag}@example.org`;

const { c, p } = await visitor();
for (const path of ["/privacy", "/terms"]) { await p.goto(URL_ + path); await p.getByText("A lawyer has not checked").waitFor(); await snap(p, path.slice(1)); }
const bare = await c.request.post(`${URL_}/api/auth/sign-up/email`, { headers: { origin: URL_ }, data: { name: "X", email: mail("bare"), password: PASS } }); assert.equal(bare.status(), 400, await bare.text());
const forged = await c.request.post(`${URL_}/api/auth/sign-up/email`, { headers: { origin: URL_ }, data: { name: "X", email: mail("bare"), password: PASS, termsVersion: "old" } }); assert.equal(forged.status(), 400); console.log("ok no account without agreeing to the terms");
await join(p, "Thandi Owner", mail("t")); await provider(p, "Delete Me College");

// Two-step sign-in
await p.goto(`${URL_}/account`); await snap(p, "account");
const on = p.locator("form", { has: p.getByRole("button", { name: "Turn on two-step sign-in" }) }); await on.locator("[name=password]").fill("wrong-password"); await on.getByRole("button").click(); await on.locator(".err").getByText("The password is not correct").waitFor(); await on.locator("[name=password]").fill(PASS); await on.getByRole("button").click();
const key = (await p.locator("code.key").innerText()).trim(); await snap(p, "two-step"); await p.fill("[name=code]", "000000"); await p.getByRole("button", { name: "Check the code" }).click(); await p.locator(".err").first().waitFor();
await p.fill("[name=code]", totp(key)); await p.getByRole("button", { name: "Check the code" }).click(); const codes = (await p.locator("pre.codes").innerText()).trim().split(/\s+/); assert.ok(codes.length >= 8); await snap(p, "backup-codes"); await p.getByRole("button", { name: "I saved them" }).click(); await p.getByText("Two-step sign-in is on").waitFor(); console.log("ok two-step sign-in turned on with a real code");
const v2 = await visitor(), q = v2.p; await signIn(q, mail("t"), PASS); await q.locator("[name=code]").waitFor(); await snap(q, "code-step");
assert.equal((await v2.c.request.get(`${URL_}/api/export`)).status(), 401); await q.fill("[name=code]", "123456"); await q.getByRole("button", { name: "Sign in" }).click(); await q.locator(".err").waitFor(); await q.fill("[name=code]", totp(key)); await q.getByRole("button", { name: "Sign in" }).click(); await q.getByText("Set up Delete Me College").waitFor(); console.log("ok password alone opens nothing, the code does");
const v3 = await visitor(); await signIn(v3.p, mail("t"), PASS); await v3.p.fill("[name=code]", codes[0]); await v3.p.getByRole("button", { name: "Sign in" }).click(); await v3.p.getByText("Set up Delete Me College").waitFor();
const v4 = await visitor(); await signIn(v4.p, mail("t"), PASS); await v4.p.fill("[name=code]", codes[0]); await v4.p.getByRole("button", { name: "Sign in" }).click(); await v4.p.locator(".err").waitFor(); console.log("ok a backup code works once only");
// Password
await p.goto(`${URL_}/account`); const ch = p.locator("form", { has: p.getByRole("button", { name: "Change password" }) }); await ch.locator("[name=password]").fill(PASS); await ch.locator("[name=new]").fill(NEW); await ch.getByRole("button").click(); await p.getByText("Password changed").waitFor(); assert.equal((await v3.c.request.get(`${URL_}/api/export`)).status(), 401); console.log("ok new password signs other devices out");

// A staff member can't delete the provider, and another provider is never touched
await p.goto(`${URL_}/settings?tab=staff`); await p.getByText("Invite someone").click(); const inv = p.locator("form", { has: p.getByRole("button", { name: "Make an invitation" }) }); await inv.locator("[name=name]").fill("Admin Ann"); await inv.locator("[name=role]").selectOption("ADMIN"); await inv.getByRole("button", { name: "Make an invitation" }).click(); const link = new URL((await p.locator(".share .small").innerText()).trim()).pathname;
const adm = await visitor(); await join(adm.p, "Admin Ann", mail("ann"), link); await adm.p.getByRole("button", { name: "Accept invitation" }).click(); await adm.p.waitForURL(URL_ + "/"); await adm.p.goto(`${URL_}/settings?tab=provider`); await adm.p.getByText("Provider details").waitFor(); assert.equal(await adm.p.getByText("Delete this provider").count(), 0);
const other = await visitor(); await join(other.p, "Other Owner", mail("o")); await provider(other.p, "Safe College");
await p.goto(`${URL_}/account`); await p.getByText("Delete my account").first().click(); const da = p.locator("form", { has: p.getByRole("button", { name: "Delete my account" }) }); await da.locator("[name=password]").fill(NEW); await da.getByRole("button").click(); await da.getByRole("button", { name: "Yes, delete my account" }).click(); await p.getByText("You are the only owner").waitFor(); console.log("ok the only owner can't leave a provider behind");
await p.goto(`${URL_}/settings?tab=provider`); await p.locator("summary", { hasText: "Delete Delete Me College" }).click(); await snap(p, "delete-provider"); const del = p.locator("form", { has: p.getByRole("button", { name: "Delete everything" }) });
const tryDelete = async (name, password) => { await del.locator("[name=name]").fill(name); await del.locator("[name=password]").fill(password); await del.getByRole("button").click(); await del.getByRole("button", { name: "Yes, delete everything" }).click(); };
await tryDelete("Wrong name", NEW); await del.getByText("The name does not match").waitFor(); await tryDelete("Delete Me College", PASS); await del.getByText("The password is not correct").waitFor(); await tryDelete("Delete Me College", NEW); await p.waitForURL("**/setup"); console.log("ok provider deleted only with the right name and password");
await adm.p.goto(URL_); await adm.p.waitForURL("**/setup"); await other.p.goto(URL_); await other.p.getByText("Set up Safe College").waitFor(); console.log("ok its staff lose access and the other provider is untouched");
// Account, with a sample academy open
await p.getByRole("button", { name: "Open the sample academy" }).click(); await p.getByText("Everyone here is made up").waitFor(); await p.goto(`${URL_}/account`); await p.getByText("Delete my account").first().click(); await da.locator("[name=password]").fill(NEW); await da.getByRole("button").click(); await da.getByRole("button", { name: "Yes, delete my account" }).click(); await p.waitForURL("**/sign-in"); await signIn(p, mail("t"), NEW); await p.locator(".err").waitFor(); console.log("ok account deleted, and it can't sign in again");
// Someone who joined before the terms existed
if (process.env.TEST_DB) { const pg = (await import("pg")).default, db = new pg.Client({ connectionString: process.env.TEST_DB }); await db.connect(); await db.query('UPDATE "User" SET "termsVersion" = NULL WHERE "email" = $1', [mail("o")]); await db.end(); await other.p.goto(URL_); await other.p.waitForURL("**/agree"); await snap(other.p, "agree"); await other.p.check("[name=agree]"); await other.p.getByRole("button", { name: "Go on" }).click(); await other.p.getByText("Set up Safe College").waitFor(); console.log("ok earlier users are asked to agree once"); }
assert.deepEqual(problems, []); console.log("Security test passed, with no browser errors."); await b.close();
