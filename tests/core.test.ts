import test from "node:test";
import assert from "node:assert/strict";
import { dueDate, holidays, isWorkingDay, workingDaysLeft } from "../core/calendar.ts";
import { checkGroup, checkLearner, checkDigitOk, rowFor, checkGroupInfo, qctoFileName, colNumber, type Learner } from "../core/qcto.ts";

const T = "2027-01-15";
const id12 = "990312012398";
const id = id12 + [..."0123456789"].find((d) => checkDigitOk(id12 + d));
const good: Learner = {
  id: "1", firstName: "Naledi", middleName: "", lastName: "O'Brien-Dube", title: "Ms", nationalId: id, altId: "", altType: "533",
  birthDate: "1999-03-12", gender: "F", equity: "BA", nationality: "SA", language: "Zul", resident: "SA", socio: "02",
  disability: "N", rating: "", immigrant: "03", address1: "12 Main Road", address2: "Suburb", address3: "Town", post1: "", post2: "", post3: "", postCode: "", areaCode: "797", phone: "", postalCode: "0001", province: "7",
  cell: "0000000001", email: "naledi@example.com", popi: "Yes", popiDate: "2027-01-10",
};
const fields = (p: Partial<Learner>) => checkLearner({ ...good, ...p }, T).filter((i) => i.blocks).map((i) => i.field);
const warns = (p: Partial<Learner>) => checkLearner({ ...good, ...p }, T).filter((i) => !i.blocks).map((i) => i.field);

test("a complete learner has no problems", () => assert.deepEqual(checkLearner(good, T), []));
const bad: [string, Partial<Learner>, string][] = [
  ["short ID", { nationalId: "99031201239" }, "nationalId"], ["letters in ID", { nationalId: "99O3120123987" }, "nationalId"],
  ["no ID at all", { nationalId: "" }, "nationalId"], ["gender differs", { gender: "M" }, "gender"],
  ["alt type missing", { altId: "P123", altType: "533" }, "altType"], ["alt type not none", { altType: "527" }, "altType"],
  ["name has digit", { lastName: "Dub3" }, "lastName"], ["missing name", { firstName: " " }, "firstName"],
  ["bad code", { equity: "African" }, "equity"], ["inherited key is not a code", { equity: "toString" }, "equity"],
  ["rating needed", { disability: "01" }, "rating"], ["rating not allowed", { rating: "02" }, "rating"],
  ["address only number", { address1: "12" }, "address1"], ["short postal code", { postalCode: "1" }, "postalCode"],
  ["cell format", { cell: "+27 82" }, "cell"], ["email", { email: "naledi.example.com" }, "email"],
  ["consent date missing", { popiDate: "" }, "popiDate"], ["consent date not allowed", { popi: "No" }, "popiDate"],
  ["impossible date", { birthDate: "1999-02-30" }, "birthDate"], ["future birth", { birthDate: "2030-01-01" }, "birthDate"],
];
for (const [name, p, f] of bad) test(name, () => assert.deepEqual(fields(p), [f]));
test("passport learner passes", () => assert.deepEqual(fields({ nationalId: "", altId: "P123", altType: "527" }), []));
test("no consent and no date passes", () => assert.deepEqual(fields({ popi: "No", popiDate: "" }), []));
test("birth date mismatch only warns", () => { assert.deepEqual(warns({ birthDate: "1999-03-13" }), ["birthDate"]); assert.deepEqual(fields({ birthDate: "1999-03-13" }), []); });
test("bad check digit only warns", () => assert.deepEqual(warns({ nationalId: id12 + ((+id[12] + 1) % 10) }), ["nationalId"]));
test("duplicate learner blocks", () => assert.equal(checkGroup([good, { ...good, id: "2" }], T).filter((i) => i.blocks).length, 1));
test("row is all text with leading zeros and compact dates", () => {
  const r = rowFor(good, { sdpCode: "DEMO", qualificationId: "1", startDate: "2027-01-11", endDate: "2027-12-01", accreditedUntil: "" }, T);
  assert.ok(Object.values(r).every((v) => typeof v === "string"));
  assert.equal(r.Z, "0001"); assert.equal(r.S, "19990312"); assert.equal(r.AQ, "20270115");
});
test("Easter 2027 and Sunday rule", () => {
  const h = holidays(2027);
  assert.equal(h["2027-03-26"], "Good Friday"); assert.equal(h["2027-03-29"], "Family Day");
  assert.ok(h["2027-03-22"]); assert.ok(!isWorkingDay("2027-12-27"));
});
test("due date skips weekends and year-end holidays", () => {
  assert.equal(dueDate("2027-01-11"), "2027-02-08"); // plain weeks
  assert.equal(dueDate("2026-12-14"), "2027-01-14"); // skips 16 Dec, 25 Dec, 1 Jan
  assert.equal(dueDate("2027-03-15"), "2027-04-15"); // skips 22, 26 and 29 March
});
test("days left", () => {
  assert.equal(workingDaysLeft("2027-02-08", "2027-02-08"), 1);
  assert.equal(workingDaysLeft("2027-02-09", "2027-02-08"), -1);
  assert.equal(workingDaysLeft("2027-02-05", "2027-02-08"), 2);
});

test("postal address defaults to home, and keeps its own when given", () => {
  const g = { sdpCode: "DEMO", qualificationId: "1", startDate: "2027-01-11", endDate: "2027-12-01", accreditedUntil: "" };
  assert.equal(rowFor(good, g, T).W, "12 Main Road");
  assert.equal(rowFor({ ...good, post1: "PO Box 5", postCode: "0002" }, g, T).AA, "0002");
  assert.equal(Object.keys(rowFor(good, g, T)).length, 43);
});
test("group problems", () => {
  const g = { sdpCode: "", qualificationId: "12a", startDate: "2027-01-11", endDate: "2027-01-01", accreditedUntil: "2026-12-31" };
  assert.equal(checkGroupInfo(g).length, 4);
});
test("file name is safe", () => assert.equal(qctoFileName(T, "A/B  Academy"), "LEISA20270115-A B Academy.xlsx"));
test("column numbers", () => assert.equal(colNumber("AQ"), 43));
test("area code only warns", () => assert.deepEqual(warns({ areaCode: "" }), ["areaCode"]));
