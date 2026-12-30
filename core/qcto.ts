// Enrolment checks based on the QCTO data load specification effective 1 June 2022.
// Pure functions: no screen or database code in this file.
export type Learner = {
  id: string; firstName: string; middleName: string; lastName: string; title: string;
  nationalId: string; altId: string; altType: string; birthDate: string; gender: string;
  equity: string; nationality: string; language: string; resident: string; socio: string;
  disability: string; rating: string; immigrant: string;
  address1: string; address2: string; address3: string; postalCode: string;
  post1: string; post2: string; post3: string; postCode: string;
  province: string; areaCode: string; phone: string; cell: string; email: string; popi: string; popiDate: string;
};
export type FieldKey = Exclude<keyof Learner, "id">;
export type Issue = { learnerId: string; field: FieldKey; column: string; blocks: boolean; message: string };
type Codes = Record<string, string>;

export const CODES: Partial<Record<FieldKey, Codes>> = {
  gender: { F: "Female", M: "Male" },
  equity: { BA: "Black African", BC: "Coloured", BI: "Indian or Asian", Wh: "White", Oth: "Other", U: "Unknown" },
  nationality: { SA: "South Africa", NAM: "Namibia", BOT: "Botswana", ZIM: "Zimbabwe", ANG: "Angola", MOZ: "Mozambique", LES: "Lesotho", SWA: "Eswatini", MAL: "Malawi", ZAM: "Zambia", SDC: "Other SADC country", U: "Unspecified" },
  language: { Afr: "Afrikaans", Eng: "English", Nde: "isiNdebele", Xho: "isiXhosa", Zul: "isiZulu", Sep: "Sepedi", Ses: "Sesotho", Set: "Setswana", Swa: "siSwati", Tsh: "Tshivenda", Xit: "Xitsonga", SASL: "SA Sign Language", Oth: "Other" },
  resident: { SA: "South African", PR: "Permanent resident", D: "Dual citizenship", O: "Other", U: "Unknown" },
  socio: { "01": "Employed", "02": "Unemployed, seeking work", "03": "Not working, not seeking", "04": "Homemaker", "06": "Scholar or student", "07": "Pensioner or retired", "08": "Not working, disabled", "09": "Not wishing to work", "10": "Not working, other", "97": "Under 15", "98": "In an institution", U: "Unspecified" },
  disability: { N: "None", "01": "Sight", "02": "Hearing", "03": "Communication", "04": "Physical", "05": "Intellectual", "06": "Emotional", "07": "Multiple", "09": "Unspecified" },
  rating: { "01": "No difficulty", "02": "Some difficulty", "03": "A lot of difficulty", "04": "Cannot do at all", "06": "Cannot yet be determined", "60": "Part of multiple difficulties", "70": "May have difficulty", "80": "Former difficulty" },
  immigrant: { "01": "Immigrant", "02": "Refugee", "03": "SA citizen" },
  altType: { "533": "None", "527": "Passport number", "565": "Refugee number", "538": "Work permit number", "540": "Birth certificate number" },
  province: { "1": "Western Cape", "2": "Eastern Cape", "3": "Northern Cape", "4": "Free State", "5": "KwaZulu-Natal", "6": "North West", "7": "Gauteng", "8": "Mpumalanga", "9": "Limpopo", N: "SA, not specified", X: "Outside SA" },
  popi: { Yes: "Yes", No: "No" },
};

export const FIELDS: { key: FieldKey; label: string; column: string }[] = [
  { key: "firstName", label: "First name", column: "P" }, { key: "middleName", label: "Middle name", column: "Q" },
  { key: "lastName", label: "Last name", column: "O" }, { key: "title", label: "Title", column: "R" },
  { key: "nationalId", label: "SA ID number", column: "C" }, { key: "altId", label: "Other ID number", column: "D" },
  { key: "altType", label: "Other ID type", column: "E" }, { key: "birthDate", label: "Birth date", column: "S" },
  { key: "gender", label: "Gender", column: "I" }, { key: "equity", label: "Equity group", column: "F" },
  { key: "nationality", label: "Nationality", column: "G" }, { key: "language", label: "Home language", column: "H" },
  { key: "resident", label: "Resident status", column: "J" }, { key: "immigrant", label: "Immigrant status", column: "N" },
  { key: "socio", label: "Work status", column: "K" }, { key: "disability", label: "Disability", column: "L" },
  { key: "rating", label: "Disability rating", column: "M" }, { key: "address1", label: "Home address", column: "T" },
  { key: "address2", label: "Suburb", column: "U" }, { key: "address3", label: "Town or city", column: "V" },
  { key: "postalCode", label: "Home postal code", column: "Z" }, { key: "province", label: "Province", column: "AF" },
  { key: "areaCode", label: "Stats SA area code", column: "AG" }, { key: "post1", label: "Postal address, if different", column: "W" },
  { key: "post2", label: "Postal suburb", column: "X" }, { key: "post3", label: "Postal town or city", column: "Y" },
  { key: "postCode", label: "Postal address code", column: "AA" }, { key: "phone", label: "Home phone", column: "AB" },
  { key: "cell", label: "Cell number", column: "AC" },
  { key: "email", label: "Email", column: "AE" }, { key: "popi", label: "POPIA consent", column: "AH" },
  { key: "popiDate", label: "POPIA consent date", column: "AI" },
];
export const fieldOf = (k: FieldKey) => FIELDS.find((f) => f.key === k)!;

const REQUIRED: FieldKey[] = ["firstName", "lastName", "title", "birthDate", "gender", "equity", "nationality", "language", "resident", "immigrant", "socio", "disability", "address1", "postalCode", "province", "popi"];

export function realDate(d: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const t = new Date(d + "T00:00:00Z");
  return !isNaN(t.getTime()) && t.toISOString().slice(0, 10) === d;
}

export function checkDigitOk(id: string) {
  let sum = 0;
  for (let i = 0; i < 13; i++) {
    let n = +id[12 - i];
    if (i % 2) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
}

export function checkLearner(l: Learner, today: string): Issue[] {
  const out: Issue[] = [];
  const add = (field: FieldKey, message: string, blocks = true) => {
    if (!out.some((i) => i.field === field && i.blocks)) out.push({ learnerId: l.id, field, column: fieldOf(field).column, blocks, message });
  };
  for (const k of REQUIRED) if (!l[k].trim()) add(k, `${fieldOf(k).label} is missing.`);
  for (const k of Object.keys(CODES) as FieldKey[]) {
    if (l[k] && !Object.hasOwn(CODES[k]!, l[k])) add(k, `"${l[k]}" is not a QCTO code. Choose one from the list.`);
  }
  for (const k of ["firstName", "middleName", "lastName"] as const) {
    if (/\d/.test(l[k])) add(k, "Names cannot contain numbers.");
    else if (l[k] && !/^[\p{L}\p{M}' .-]+$/u.test(l[k])) add(k, "Use only letters, spaces, hyphens, full stops and apostrophes.");
  }
  if (l.birthDate && !realDate(l.birthDate)) add("birthDate", "This is not a real date.");
  else if (l.birthDate > today) add("birthDate", "Birth date is in the future.");

  const id = l.nationalId;
  if (id) {
    if (!/^\d+$/.test(id)) add("nationalId", "Use digits only, with no spaces.");
    else if (id.length !== 13) add("nationalId", `ID number has ${id.length} digits. It needs 13.`);
    else {
      const fromId = +id[6] >= 5 ? "M" : "F";
      if (l.gender && fromId !== l.gender) add("gender", `The ID number says ${CODES.gender![fromId].toLowerCase()}. Check the ID number and gender.`);
      if (l.birthDate && l.birthDate.slice(2).replaceAll("-", "") !== id.slice(0, 6)) add("birthDate", "Birth date does not match the ID number.", false);
      if (!checkDigitOk(id)) add("nationalId", "The last digit does not add up. Look for a typing mistake.", false);
    }
    if (!l.altId && l.altType !== "533") add("altType", "Choose None, because there is an SA ID number.");
  } else if (!l.altId) add("nationalId", "Enter an SA ID number, or another ID number.");
  if (l.altId && (!l.altType || l.altType === "533")) add("altType", "Choose the type of ID used.");

  if (l.disability && l.disability !== "N" && !l.rating) add("rating", "Choose a rating, because a disability is recorded.");
  if ((l.disability === "N" || !l.disability) && l.rating) add("rating", "Clear the rating, because no disability is recorded.");
  if (l.address1 && /^[\d\s]+$/.test(l.address1)) add("address1", "The first address line cannot be only a number. Add the street name.");
  if (l.post1 && /^[\d\s]+$/.test(l.post1)) add("post1", "The first address line cannot be only a number.");
  for (const k of ["address1", "address2", "address3", "post1", "post2", "post3"] as const) {
    if (l[k] && !/^[\p{L}\p{M}\d #&()/\\:._',-]+$/u.test(l[k])) add(k, "This address has a symbol the QCTO does not allow.");
  }
  for (const k of ["postalCode", "postCode"] as const) if (l[k] && !/^\d{4}$/.test(l[k])) add(k, "Postal code needs exactly 4 digits. Keep the leading zero.");
  if (l.post1 && !l.postCode) add("postCode", "Add the code for the postal address.");
  if (!l.post1 && (l.post2 || l.post3 || l.postCode)) add("post1", "Add the first line of the postal address, or clear the other postal lines.");
  for (const k of ["phone", "cell"] as const) if (l[k] && !/^\d+$/.test(l[k])) add(k, "Use digits only, with no spaces or plus sign.");
  if (!l.areaCode) add("areaCode", "Stats SA area code is blank. Check that it matches the province.", false);
  if (l.email && !/^[\w.<>-]+@[\w.<>-]+$/.test(l.email)) add("email", "This email address is not complete, or has a symbol the QCTO does not allow.");
  if (l.popi === "Yes" && !l.popiDate) add("popiDate", "Add the date the learner gave consent.");
  if (l.popi === "Yes" && l.popiDate && !realDate(l.popiDate)) add("popiDate", "This is not a real date.");
  if (l.popi === "No" && l.popiDate) add("popiDate", "Clear the date, because consent is No.");
  return out;
}

export function checkGroup(learners: Learner[], today: string): Issue[] {
  const out = learners.flatMap((l) => checkLearner(l, today));
  const seen = new Map<string, Learner>();
  for (const l of learners) {
    const key = l.nationalId || l.altId;
    if (!key) continue;
    const first = seen.get(key);
    if (first) out.push({ learnerId: l.id, field: l.nationalId ? "nationalId" : "altId", column: l.nationalId ? "C" : "D", blocks: true, message: `Same ID number as ${first.firstName} ${first.lastName}.` });
    else seen.set(key, l);
  }
  return out;
}

const compact = (d: string) => d.replaceAll("-", "");
export const RULES = "QCTO-2022-06";
export type GroupInfo = { sdpCode: string; qualificationId: string; startDate: string; endDate: string; accreditedUntil: string };

// Problems with the provider, qualification or group, not with one learner.
export function checkGroupInfo(g: GroupInfo): string[] {
  const out: string[] = [];
  if (!g.sdpCode.trim()) out.push("Your SDP code is missing. Add it in Settings.");
  if (!/^\d+$/.test(g.qualificationId)) out.push("The qualification ID must be digits only. Correct it in Settings.");
  if (!realDate(g.endDate) || g.endDate <= g.startDate) out.push("The expected completion date must be after the start date.");
  if (g.accreditedUntil && g.startDate > g.accreditedUntil) out.push(`Training starts after your accreditation for this qualification ends (${g.accreditedUntil}).`);
  return out;
}

export const EXTRA_COLUMNS: Record<string, string> = {
  A: "SDP code", B: "Qualification ID", AD: "Fax number", AJ: "Expected completion date", AK: "Statement of results status", AL: "Statement of results date",
  AM: "Assessment centre code", AN: "EISA readiness", AO: "Foundational learning", AP: "Foundational learning result number", AQ: "Date stamp",
};

export const colNumber = (c: string) => [...c].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);

// Column letter to text value. Every value is text, never a number or a date.
export function rowFor(l: Learner, g: GroupInfo, today: string): Record<string, string> {
  const row: Record<string, string> = Object.fromEntries(Object.keys(EXTRA_COLUMNS).map((c) => [c, ""]));
  for (const f of FIELDS) row[f.column] = (f.key === "birthDate" || f.key === "popiDate" ? compact(l[f.key]) : l[f.key]).trim();
  Object.assign(row, { A: g.sdpCode.trim(), B: g.qualificationId, AJ: compact(g.endDate), AQ: compact(today) });
  if (!l.post1) Object.assign(row, { W: row.T, X: row.U, Y: row.V, AA: row.Z });
  return row;
}

export const qctoFileName = (today: string, sdpName: string) => `LEISA${compact(today)}-${sdpName.replace(/[\\/:*?"<>|\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim()}.xlsx`;

export const blankLearner = (): Omit<Learner, "id"> => ({
  ...(Object.fromEntries(FIELDS.map((f) => [f.key, ""])) as Omit<Learner, "id">), altType: "533",
});
