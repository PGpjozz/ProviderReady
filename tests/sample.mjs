// Opens the sample academy, checks that every screen has data, then deletes it. Local test copy only.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
const URL_ = process.env.APP_URL ?? "http://localhost:3200", OUT = process.env.OUT ?? "/tmp/pr-sample";
if (!/localhost/.test(URL_)) throw new Error("Run this only against a local test copy");
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] }), problems = [];
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, extraHTTPHeaders: { "x-forwarded-for": "10.1.0.1" } }), p = await c.newPage(); p.setDefaultTimeout(9000);
p.on("pageerror", (e) => problems.push(e.message)); p.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
let shot = 0; const snap = async (n) => { await p.waitForLoadState("networkidle"); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(o <= 1, `${n} is ${o}px too wide`); await p.screenshot({ path: `${OUT}/${String(++shot).padStart(2, "0")}-${n}.png` }); };
await p.goto(`${URL_}/sign-up`); await snap("sign-up"); await p.fill("[name=name]", "Sam Tester"); await p.fill("[name=email]", `sam${Date.now()}@example.org`); await p.fill("[name=password]", "a-long-test-password"); await p.check("[name=agree]"); await p.click("button.main"); await p.waitForURL("**/setup"); await snap("setup");
await p.fill("[name=name]", "My Real College"); await p.fill("[name=number]", "R-1"); await p.getByRole("button", { name: "Add provider" }).click(); await p.getByText("Set up My Real College").waitFor(); await snap("new-home");
await p.getByRole("button", { name: "Open the sample academy" }).click(); await p.getByText("Everyone here is made up").waitFor(); await snap("sample-home"); await p.screenshot({ path: `${OUT}/home-full.png`, fullPage: true });
const go = async (link) => { await p.goto(URL_ + "/groups"); await p.getByRole("link", { name: link }).click(); await p.locator("nav.tabs").waitFor(); return new URL(p.url()).pathname; };
const A = (await go("Plumbing Group A")).split("/").slice(0, 3).join("/"), B = (await go("Electrical Group B")).split("/").slice(0, 3).join("/");
for (const [n, path] of [["groups", "/groups"], ["learners", A], ["progress", `${A}/progress`], ["registers", `${A}/registers`], ["register-new", `${B}/registers/new`], ["results", `${A}/results`], ["logbook", `${A}/logbook`], ["enrolment", `${B}/enrolment`], ["monitoring", "/evidence"], ["calendar", "/calendar"], ["more", "/more"], ["settings", "/settings"], ["search", "/learners"]]) { await p.goto(URL_ + path); await snap(n); }
await p.goto(`${URL_}${B}/enrolment`); await p.getByText("Fix 3 problems to get the file").waitFor(); console.log("ok sample file has 3 mistakes to fix");
await p.goto(`${URL_}${A}/progress`); await p.getByText("Each learner").waitFor(); assert.match(await p.locator("main").innerText(), /Rofhiwa Mudau[\s\S]*Missed the last \d+ registers/); console.log("ok learner at risk is flagged");
await p.goto(`${URL_}${A}/learners/new`); await snap("learner-form"); await p.goto(`${URL_}${A}/results`); await p.getByRole("button", { name: "I agree" }).first().click(); await p.locator("button:has-text('Saving')").waitFor({ state: "detached" }); console.log("ok can moderate a sample result");
await p.goto(`${URL_}${B}/registers/new`); await p.getByRole("button", { name: "Sign", exact: true }).first().click(); for (let i = 0; i < 2; i++) { const box = await p.locator("dialog canvas").boundingBox(); await p.mouse.move(box.x + 30, box.y + 40); await p.mouse.down(); await p.mouse.move(box.x + 120, box.y + 80); await p.mouse.up(); if (!i) { await snap("sign"); await p.getByRole("button", { name: /^Save, next is/ }).click(); } else await p.getByRole("button", { name: "Save signature" }).click(); } await p.getByText("2 of 6 signed").waitFor(); console.log("ok signing goes on to the next learner");
await p.setViewportSize({ width: 1280, height: 850 }); for (const [n, path] of [["wide-home", "/"], ["wide-progress", `${A}/progress`], ["wide-settings", "/settings"]]) { await p.goto(URL_ + path); await snap(n); } await p.setViewportSize({ width: 390, height: 844 });
await p.goto(`${URL_}/more`); await p.getByRole("button", { name: "Delete the sample academy" }).click(); await p.getByRole("button", { name: "Yes, delete the sample academy" }).click(); await p.getByText("Set up My Real College").waitFor(); console.log("ok sample deleted, real provider still there");
assert.deepEqual(problems, []); console.log("Sample test passed, with no browser errors."); await b.close();
