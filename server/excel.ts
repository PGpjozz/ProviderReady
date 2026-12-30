import "server-only";
import ExcelJS from "exceljs";
import type { Progress } from "../core/progress";
import { EXTRA_COLUMNS, FIELDS, colNumber } from "../core/qcto";

const COLUMNS: [string, string][] = [...Object.entries(EXTRA_COLUMNS), ...FIELDS.map((f): [string, string] => [f.column, f.label])].sort((a, b) => colNumber(a[0]) - colNumber(b[0]));

// The heading row of the QCTO template is the first row with most of its 43 columns filled.
export function findHeadings(book: ExcelJS.Workbook) {
  for (const sheet of book.worksheets) {
    for (let r = 1; r <= Math.min(sheet.rowCount, 30); r++) {
      let filled = 0;
      for (let c = 1; c <= 43; c++) if (sheet.getRow(r).getCell(c).text.trim()) filled++;
      if (filled >= 38 && /national/i.test(sheet.getRow(r).getCell(3).text)) return { sheet, row: r };
    }
  }
  return null;
}

export async function loadBook(data: Uint8Array) {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(Buffer.from(data) as unknown as ArrayBuffer);
  return book;
}

// Fills the provider's own copy of the QCTO template, or a plain checking copy when there is none.
export async function buildEnrolmentFile(rows: Record<string, string>[], template?: Uint8Array | null) {
  let book: ExcelJS.Workbook, sheet: ExcelJS.Worksheet, first: number;
  if (template) {
    book = await loadBook(template);
    const at = findHeadings(book);
    if (!at) throw new Error("The template headings were not found");
    sheet = at.sheet; first = at.row + 1;
    for (let r = first; r <= Math.max(sheet.rowCount, first + rows.length); r++) for (let c = 1; c <= 43; c++) {
      const cell = sheet.getRow(r).getCell(c);
      if (cell.value !== null) cell.value = null; // clears sample rows, keeps the formatting
    }
  } else {
    book = new ExcelJS.Workbook();
    sheet = book.addWorksheet("Checking copy"); first = 2;
    COLUMNS.forEach(([col, name]) => { sheet.getCell(`${col}1`).value = name; sheet.getColumn(col).width = 20; });
    sheet.getRow(1).font = { bold: true };
  }
  rows.forEach((row, i) => COLUMNS.forEach(([col]) => {
    const cell = sheet.getCell(`${col}${first + i}`);
    cell.numFmt = "@";
    if (row[col]) cell.value = row[col];
  }));
  const out = new Uint8Array(await book.xlsx.writeBuffer());

  // Open the finished file again and compare every cell before anyone can download it.
  const check = (await loadBook(out)).getWorksheet(sheet.name)!;
  rows.forEach((row, i) => COLUMNS.forEach(([col]) => {
    const v = check.getCell(`${col}${first + i}`).value;
    if ((v ?? "") !== (row[col] || "")) throw new Error(`Cell ${col}${first + i} did not save correctly`);
  }));
  return out;
}

// Progress of a whole group: one sheet with totals and one with every register.
export async function progressBook(name: string, rows: { name: string; p: Progress; marks: Map<string, string> }[], sessions: { id: string; date: string; module: string }[]) {
  const book = new ExcelJS.Workbook(), a = book.addWorksheet("Progress"), b = book.addWorksheet("Attendance");
  a.addRow(["Learner", "Attendance %", "Registers attended", "Registers", "Modules competent", "Modules", "Signed workplace hours", "Needs attention"]);
  rows.forEach((r) => a.addRow([r.name, r.p.attendance, r.p.attended, r.p.registers, r.p.competent, r.p.modules, r.p.hours, r.p.risks.join(". ")]));
  b.addRow(["Learner", ...sessions.map((s) => `${s.date} ${s.module}`)]);
  rows.forEach((r) => b.addRow([r.name, ...sessions.map((s) => r.marks.get(s.id) ?? "")]));
  for (const s of [a, b]) { s.getRow(1).font = { bold: true }; s.getRow(1).alignment = { wrapText: true, vertical: "top" }; s.columns.forEach((c, i) => { c.width = i ? 16 : 28; }); s.views = [{ state: "frozen", xSplit: 1, ySplit: 1 }]; }
  a.getColumn(8).width = 60; book.title = name;
  return new Uint8Array(await book.xlsx.writeBuffer());
}
