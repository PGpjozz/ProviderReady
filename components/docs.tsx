import { ActionForm } from "./ui";
import { nice } from "@/core/calendar";
import { DOCS } from "@/core/readiness";
import { removeEvidence, toggleNotNeeded, uploadEvidence } from "@/server/actions";
type Item = { id: string; type: string; fileId: string; name: string; expiresOn: string };
export function Docs({ scope, items, today, canEdit, canRemove, groupId, learnerId, notNeeded = [] }: { scope: "provider" | "group" | "learner"; items: Item[]; today: string; canEdit: boolean; canRemove: boolean; groupId?: string; learnerId?: string; notNeeded?: string[] }) {
  return <ul className="list">{DOCS.filter((d) => d.scope === scope).map((d) => {
    const mine = items.filter((i) => i.type === d.type), ok = mine.some((i) => !i.expiresOn || i.expiresOn >= today), off = notNeeded.includes(d.type);
    return <li key={d.type} id={d.type} className="item"><span className={ok || off ? "dot on" : "dot"} role="img" aria-label={ok ? "In place" : off ? "Not needed" : "Missing"} /><div>
      <b>{d.name}</b><p className="small soft">{off ? "Marked as not needed" : d.hint}</p>
      {mine.map((i) => <div key={i.id} className="row"><a href={`/api/files/${i.fileId}`} target="_blank">{i.name}</a>{i.expiresOn && <span className={i.expiresOn < today ? "tag bad" : "tag"}>{i.expiresOn < today ? "Expired" : "Until"} {nice(i.expiresOn)}</span>}
        {canRemove && <ActionForm action={removeEvidence} button="Remove" plain className="" confirm="Remove this document from the monitoring file?"><input type="hidden" name="id" value={i.id} /></ActionForm>}</div>)}
      {canEdit && !off && <details><summary>{mine.length ? "Add another" : "Upload"}</summary><ActionForm action={uploadEvidence} button="Upload" busy="Uploading" reset>
        <input type="hidden" name="type" value={d.type} />{groupId && <input type="hidden" name="groupId" value={groupId} />}{learnerId && <input type="hidden" name="learnerId" value={learnerId} />}
        <label>File or photo, up to 4 MB<input type="file" name="file" required accept=".pdf,.jpg,.jpeg,.png,.docx,.xlsx" /></label>
        <label>{d.expires ? "Expires on" : "Expires on, if it does"}<input type="date" name="expires" required={d.expires} /></label></ActionForm></details>}
      {canRemove && d.optional && !mine.length && <ActionForm action={toggleNotNeeded} button={off ? "Mark as needed" : "Mark as not needed"} plain className=""><input type="hidden" name="type" value={d.type} /></ActionForm>}
    </div></li>;
  })}</ul>;
}
