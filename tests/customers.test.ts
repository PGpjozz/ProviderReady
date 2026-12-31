import assert from "node:assert/strict";
import test from "node:test";
import { addMonth, nextPaidUntil, rand, standing, whatsApp } from "../core/customers.ts";
const c = (status: "TRIAL" | "ACTIVE" | "PAUSED" | "ENDED", trialEnds: string | null = null, paidUntil: string | null = null) => standing({ status, trialEnds, paidUntil }, "2027-01-10");
test("standing says who needs attention", () => {
  assert.equal(c("TRIAL").act, false); assert.equal(c("TRIAL", "2027-01-09").label, "Trial ended"); assert.equal(c("TRIAL", "2027-01-10").act, true); assert.equal(c("TRIAL", "2027-02-10").act, false);
  assert.equal(c("ACTIVE").label, "Payment due"); assert.equal(c("ACTIVE", null, "2027-01-09").act, true); assert.equal(c("ACTIVE", null, "2027-01-10").tone, "good"); assert.equal(c("PAUSED", null, "2026-01-01").act, false);
});
test("a month later, also at the end of a month and year", () => {
  assert.equal(addMonth("2027-01-31"), "2027-02-28"); assert.equal(addMonth("2028-01-31"), "2028-02-29"); assert.equal(addMonth("2026-12-31"), "2027-01-31"); assert.equal(addMonth("2027-03-15"), "2027-04-15");
  assert.equal(nextPaidUntil("2027-02-01", "2027-01-10"), "2027-03-01"); assert.equal(nextPaidUntil("2026-11-01", "2027-01-10"), "2027-02-10"); assert.equal(nextPaidUntil(null, "2027-01-10"), "2027-02-10");
});
test("phone numbers and money", () => {
  assert.equal(whatsApp("082 123 4567"), "27821234567"); assert.equal(whatsApp("+27 82 123 4567"), "27821234567"); assert.equal(whatsApp("123"), ""); assert.equal(rand(1799), "R1 799"); assert.equal(rand(1234567), "R1 234 567"); assert.equal(rand(0), "R0");
});
