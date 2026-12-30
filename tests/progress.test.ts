import assert from "node:assert/strict";
import { test } from "node:test";
import { parseModules } from "../core/modules.ts";
import { progressOf, weekly } from "../core/progress.ts";
const marks = (s: string) => [...s].map((c, i) => ({ date: `2026-11-${String(i + 1).padStart(2, "0")}`, status: { P: "PRESENT", L: "LATE", A: "ABSENT" }[c]! }));
const modules = [{ id: "a", code: "KM-01" }, { id: "b", code: "PM-01" }];
const of = (m: string, results: { moduleId: string; attempt: number; outcome: string; upheld: boolean | null }[] = []) => progressOf({ marks: marks(m), results, modules, signedHours: 0 }, 80);
test("late counts as attended", () => assert.equal(of("PLPLP").attendance, 100));
test("no registers means no rate and no warning", () => { assert.equal(of("").attendance, null); assert.deepEqual(of("").risks, []); });
test("low attendance warns only from five registers", () => { assert.deepEqual(of("PAPA").risks, []); assert.deepEqual(of("PAPAP").risks, ["Attendance is 60%"]); assert.deepEqual(of("PPPPA").risks, []); });
test("three missed in a row warns", () => assert.ok(of("PPPPPPPPPPPPPPPAAA").risks.includes("Missed the last 3 registers")));
test("only the latest attempt counts", () => {
  const r = (attempt: number, outcome: string, upheld: boolean | null = null) => ({ moduleId: "a", attempt, outcome, upheld });
  assert.equal(of("", [r(2, "COMPETENT"), r(1, "NOT_YET_COMPETENT")]).competent, 1);
  assert.deepEqual(of("", [r(1, "COMPETENT", false)]).risks, ["Needs another attempt at KM-01"]);
});
test("weeks run Monday to Sunday and may be empty", () => {
  const w = weekly([{ date: "2026-12-28", status: "PRESENT" }, { date: "2026-12-27", status: "ABSENT" }], "2026-12-31", 3);
  assert.deepEqual(w.map((x) => [x.start, x.rate]), [["2026-12-14", null], ["2026-12-21", 0], ["2026-12-28", 100]]);
});
test("pasted modules", () => {
  const r = parseModules("• 641201-KM-01, Introduction to the trade, NQF Level 3, 4 Credits\nPM-02: Fit pipes\nWM-01\tWork on site (NQF level 4)\nTotal\n\nPM-02 Fit pipes again");
  assert.deepEqual(r.good, [{ code: "641201-KM-01", title: "Introduction to the trade", workplace: false }, { code: "PM-02", title: "Fit pipes", workplace: false }, { code: "WM-01", title: "Work on site", workplace: true }]);
  assert.deepEqual(r.bad, ["Total"]);
});
