"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { convert, guessColumns, parseCsv, type Cell } from "@/core/import";
import { FIELDS, blankLearner, checkGroup, type FieldKey } from "@/core/qcto";
import { importLearners, type Result } from "@/server/actions";

async function read(file: File): Promise<Cell[][]> {
  if (/\.csv$/i.test(file.name)) return parseCsv(await file.text()).map((r) => r.map((text) => ({ text, number: false })));
  const { default: Excel } = await import("exceljs"), book = new Excel.Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  const sheet = book.worksheets.find((s) => s.actualRowCount > 1) ?? book.worksheets[0], out: Cell[][] = [];
  sheet.eachRow((row) => {
    const cells: Cell[] = [];
    for (let c = 1; c <= Math.min(sheet.columnCount, 60); c++) { const cell = row.getCell(c), v = cell.value; cells.push({ text: v instanceof Date ? v.toISOString().slice(0, 10) : cell.text ?? "", number: typeof v === "number" }); }
    if (cells.some((c) => c.text.trim())) out.push(cells);
  });
  return out;
}

export function ImportForm({ groupId, today }: { groupId: string; today: string }) {
  const [rows, setRows] = useState<Cell[][]>([]), [map, setMap] = useState<(FieldKey | "")[]>([]), [msg, setMsg] = useState<Result>(null), [busy, setBusy] = useState(false);
  const open = async (f?: File) => {
    setMsg(null); setRows([]);
    if (!f) return;
    try {
      const all = await read(f);
      // The headings are the row that matches the most field names.
      const best = all.slice(0, 10).map((r, i) => [guessColumns(r.map((c) => c.text)).filter(Boolean).length, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0];
      if (!best || all.length < best[1] + 2) return setMsg({ error: "This file needs a heading row and at least one learner." });
      setRows(all.slice(best[1])); setMap(guessColumns(all[best[1]].map((c) => c.text)));
    } catch { setMsg({ error: "This file could not be read. Save it as .xlsx or .csv and try again." }); }
  };
  // On a slow phone a file can be chosen before the page is ready to notice.
  const picked = useRef<HTMLInputElement>(null), once = useRef(false);
  useEffect(() => { if (!once.current) { once.current = true; if (picked.current?.files?.[0]) open(picked.current.files[0]); } });
  const people = rows.slice(1).map((r, i) => { const p = { ...blankLearner(), id: String(i) }; map.forEach((k, c) => { if (k && r[c]) p[k] = convert(k, r[c]); }); if (!p.altType) p.altType = "533"; return p; }).filter((p) => p.firstName || p.lastName);
  const issues = checkGroup(people, today).filter((i) => i.blocks), clean = people.filter((p) => !issues.some((i) => i.learnerId === p.id)).length;
  const save = async () => { setBusy(true); try { const r = await importLearners(groupId, people.map(({ id: _, ...p }) => p)); setMsg(r); if (r?.ok) setRows([]); } catch { setMsg({ error: "That didn’t save. Check your connection and try again." }); } setBusy(false); };
  return <><section className="card"><Link href={`/groups/${groupId}`}>Back to learners</Link><h2>Import learners</h2><p>Use your own Excel or CSV file with one learner per row. The first row must be headings.</p>
      <label>Spreadsheet<input ref={picked} type="file" accept=".xlsx,.csv" onChange={(e) => open(e.target.files?.[0])} /></label>{msg?.error && <p className="err" role="alert">{msg.error}</p>}{msg?.ok && <p className="ok" role="status">{msg.ok} <Link href={`/groups/${groupId}`}>See the learners</Link></p>}</section>
    {rows.length > 0 && <><section className="card"><h2>Match your columns</h2><div className="fields">{rows[0].map((h, i) => <label key={i}>{h.text || `Column ${i + 1}`}<span className="small soft">{rows[1]?.[i]?.text.slice(0, 40) || "Empty"}</span><select value={map[i]} onChange={(e) => setMap(map.map((m, j) => (j === i ? (e.target.value as FieldKey | "") : m === e.target.value ? "" : m)))}><option value="">Don’t import</option>{FIELDS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select></label>)}</div></section>
      <section className="card"><h2>{people.length} learners found</h2><p>{clean} have no problems. {people.length - clean > 0 && `${people.length - clean} need fixing. You can import them now and fix them in the app.`}</p>
        <ul className="list">{people.filter((p) => issues.some((i) => i.learnerId === p.id)).slice(0, 20).map((p) => <li key={p.id}><b>{p.firstName} {p.lastName}</b><p className="small soft">{issues.filter((i) => i.learnerId === p.id).slice(0, 4).map((i) => i.message).join(" ")}</p></li>)}</ul>
        <div className="row"><span /><button className="btn main" disabled={busy || !people.length} onClick={save}>{busy ? "Importing" : `Import ${people.length} learners`}</button></div></section></>}</>;
}
