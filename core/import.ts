// Turns a provider's own spreadsheet into learner details. Pure functions.
import { CODES, FIELDS, checkDigitOk, realDate, type FieldKey } from "./qcto.ts";
export type Cell = { text: string; number: boolean };

const clean = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
const NAMES: Partial<Record<FieldKey, string[]>> = {
  firstName: ["firstname", "firstnames", "name", "names", "learnerfirstname"], middleName: ["middlename", "secondname", "learnermiddlename"], lastName: ["lastname", "surname", "learnerlastname"], title: ["title", "learnertitle"],
  nationalId: ["idnumber", "idno", "id", "said", "nationalid", "saidnumber", "identitynumber"], altId: ["passport", "passportnumber", "alternateid", "learneralternateid", "otheridnumber"], altType: ["alternateidtype", "alternativeidtype", "otheridtype", "idtype"],
  birthDate: ["birthdate", "dateofbirth", "dob", "learnerbirthdate"], gender: ["gender", "sex", "gendercode"], equity: ["equity", "race", "equitycode", "populationgroup", "equitygroup"], nationality: ["nationality", "nationalitycode"], language: ["language", "homelanguage", "homelanguagecode"],
  resident: ["residentstatus", "citizenresidentstatuscode", "citizenship"], socio: ["socioeconomicstatus", "socioeconomicstatuscode", "employmentstatus", "workstatus"], disability: ["disability", "disabilitystatus", "disabilitystatuscode"], rating: ["disabilityrating"], immigrant: ["immigrantstatus"],
  address1: ["address", "address1", "homeaddress", "homeaddress1", "learnerhomeaddress1", "streetaddress"], address2: ["address2", "suburb", "homeaddress2", "learnerhomeaddress2"], address3: ["address3", "town", "city", "townorcity", "homeaddress3", "learnerhomeaddress3"], postalCode: ["postalcode", "homepostalcode", "homeaddresspostalcode", "learnerhomeaddresspostalcode", "code"],
  post1: ["postaladdress", "postaladdress1", "learnerpostaladdress1"], post2: ["postaladdress2", "learnerpostaladdress2"], post3: ["postaladdress3", "learnerpostaladdress3"], postCode: ["postaladdresscode", "postaladdresspostcode", "learnerpostaladdresspostcode"], province: ["province", "provincecode"], areaCode: ["statssaareacode", "areacode"],
  phone: ["phone", "telephone", "homephone", "learnerphonenumber"], cell: ["cell", "cellphone", "cellnumber", "mobile", "contactnumber", "learnercellphonenumber"], email: ["email", "emailaddress", "learneremailaddress"], popi: ["popi", "popia", "popiactagree", "popiaconsent"], popiDate: ["popidate", "popiadate", "popiactdate", "popiaconsentdate"],
};
export const guessColumns = (headings: string[]): (FieldKey | "")[] => {
  const used = new Set<FieldKey>();
  return headings.map((h) => {
    const k = FIELDS.find((f) => !used.has(f.key) && (clean(f.label) === clean(h) || NAMES[f.key]?.includes(clean(h))))?.key;
    if (k) used.add(k);
    return k ?? "";
  });
};

const SAME: Partial<Record<FieldKey, Record<string, string>>> = {
  gender: { m: "M", f: "F", man: "M", woman: "F" }, equity: { african: "BA", black: "BA", indian: "BI", asian: "BI" }, nationality: { southafrican: "SA", rsa: "SA", zimbabwean: "ZIM", swaziland: "SWA" },
  resident: { citizen: "SA", sacitizen: "SA" }, socio: { unemployed: "02", student: "06" }, disability: { no: "N", nodisability: "N" }, popi: { y: "Yes", n: "No", true: "Yes", false: "No", agree: "Yes" }, province: { kzn: "5", gp: "7", wc: "1", ec: "2", nc: "3", fs: "4", nw: "6", mp: "8", lp: "9" },
  language: { ndebele: "Nde", xhosa: "Xho", zulu: "Zul", northernsotho: "Sep", sotho: "Ses", tswana: "Set", swati: "Swa", swazi: "Swa", venda: "Tsh", tsonga: "Xit" },
};

export function toDate(raw: string) {
  const s = raw.trim();
  let m = s.match(/^(\d{4})[-/.]?(\d{2})[-/.]?(\d{2})$/);
  if (m) return realDate(`${m[1]}-${m[2]}-${m[3]}`) ? `${m[1]}-${m[2]}-${m[3]}` : s;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/); // day first, as written in South Africa
  const d = m && `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return d && realDate(d) ? d : s;
}

export function convert(k: FieldKey, c: Cell): string {
  const s = c.text.trim().replace(/\s+/g, " ");
  if (!s) return "";
  if (k === "birthDate" || k === "popiDate") return toDate(s);
  if (k === "nationalId") {
    const d = s.replace(/[\s-]/g, "");
    // Excel drops leading zeros from numbers. Put them back only when the check digit proves it.
    if (c.number && d.length < 13 && d.length >= 11 && checkDigitOk(d.padStart(13, "0"))) return d.padStart(13, "0");
    return d;
  }
  if (k === "postalCode" || k === "postCode") return c.number && /^\d{1,3}$/.test(s) ? s.padStart(4, "0") : s;
  if (k === "phone" || k === "cell") {
    const d = s.replace(/[\s()-]/g, "").replace(/^\+27/, "0");
    return c.number && /^\d{9}$/.test(d) ? "0" + d : d;
  }
  const codes = CODES[k];
  if (codes) {
    const exact = Object.keys(codes).find((x) => x.toLowerCase() === s.toLowerCase()) ?? (c.number ? Object.keys(codes).find((x) => x === s.padStart(2, "0")) : undefined);
    return exact ?? SAME[k]?.[clean(s)] ?? Object.entries(codes).find(([, t]) => clean(t) === clean(s))?.[0] ?? s;
  }
  return s;
}

export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, ""), first = text.split(/\r?\n/, 1)[0], sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [[]];
  let cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c; }
    else if (c === '"') quoted = true;
    else if (c === sep) { rows.at(-1)!.push(cell); cell = ""; }
    else if (c === "\n") { rows.at(-1)!.push(cell); cell = ""; rows.push([]); }
    else if (c !== "\r") cell += c;
  }
  rows.at(-1)!.push(cell);
  return rows.filter((r) => r.some((x) => x.trim()));
}
