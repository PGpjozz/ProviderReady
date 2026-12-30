"use client";
import { useState } from "react";
import { ActionForm } from "./ui";
import { fixField, saveLearner } from "@/server/actions";
import { CODES, FIELDS, checkLearner, fieldOf, type FieldKey, type Issue, type Learner } from "@/core/qcto";

function Input({ k, value, onChange, issue, name }: { k: FieldKey; value: string; onChange: (v: string) => void; issue?: Issue; name: string }) {
  const f = fieldOf(k), codes = CODES[k], p = { name, value, onChange: (e: { target: { value: string } }) => onChange(e.target.value), "aria-invalid": issue?.blocks || undefined };
  return <label className={issue?.blocks ? "err" : undefined}><span style={{ color: "var(--ink)" }}>{f.label}</span>
    {codes ? <select {...p}><option value="">Choose</option>{value && !codes[value] && <option value={value}>{value} (not a QCTO code)</option>}{Object.entries(codes).map(([c, t]) => <option key={c} value={c}>{t}</option>)}</select>
      : <input {...p} type={k === "birthDate" || k === "popiDate" ? "date" : "text"} inputMode={["nationalId", "postalCode", "postCode", "phone", "cell", "areaCode"].includes(k) ? "numeric" : undefined} maxLength={100} autoComplete="off" />}
    {issue && <span className={issue.blocks ? "err" : "warn"}>{issue.message}</span>}</label>;
}

const PARTS: [string, FieldKey[]][] = [
  ["Name and ID", ["title", "firstName", "middleName", "lastName", "nationalId", "altId", "altType", "birthDate", "gender"]],
  ["Contact", ["cell", "phone", "email"]],
  ["Home address", ["address1", "address2", "address3", "postalCode", "province", "areaCode"]],
  ["Postal address, only if different", ["post1", "post2", "post3", "postCode"]],
  ["About the learner", ["equity", "nationality", "language", "resident", "immigrant", "socio", "disability", "rating"]],
  ["POPIA consent", ["popi", "popiDate"]],
];

// `hidden` holds the last digits of ID numbers that were not sent to this page.
export function LearnerForm({ learner, groupId, learnerId, today, hidden }: { learner: Omit<Learner, "id">; groupId: string; learnerId?: string; today: string; hidden?: { nationalId: string; altId: string; showLink: string } }) {
  const [d, setD] = useState(learner);
  const issues = learnerId ? checkLearner({ ...d, id: "x" }, today).filter((i) => !hidden || !["nationalId", "altId", "altType", "gender", "birthDate"].includes(i.field)) : [];
  return <ActionForm action={saveLearner} button="Save learner">
    <input type="hidden" name="groupId" value={groupId} />{learnerId && <input type="hidden" name="learnerId" value={learnerId} />}
    {PARTS.map(([title, keys]) => <fieldset key={title}><legend>{title}</legend><div className="fields">{FIELDS.filter((f) => keys.includes(f.key)).map(({ key, label }) => hidden && (key === "nationalId" || key === "altId")
      ? <div key={key}><b className="small">{label}</b><p>{hidden[key] ? `Ends in ${hidden[key]}` : "Not filled in"}</p><a href={hidden.showLink}>Show or change</a></div>
      : <Input key={key} k={key} name={key} value={d[key]} onChange={(v) => setD({ ...d, [key]: v })} issue={issues.find((i) => i.field === key)} />)}</div></fieldset>)}
  </ActionForm>;
}

export function FixForm({ issue, value }: { issue: Issue; value: string }) {
  const [v, setV] = useState(value), secret = issue.field === "nationalId" || issue.field === "altId";
  return <div className={issue.blocks ? "fix" : "fix soft-fix"}><p>{issue.message} <span className="small soft">Column {issue.column}</span></p>
    <ActionForm action={fixField} button="Save" className="inline"><input type="hidden" name="learnerId" value={issue.learnerId} /><input type="hidden" name="field" value={issue.field} />
      <Input k={issue.field} name="value" value={v} onChange={setV} />{secret && value === "" && <span className="small soft">Type the full number. The saved one is hidden.</span>}</ActionForm></div>;
}
