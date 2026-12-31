"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SignaturePad } from "./ui";

type Mark = { status: "PRESENT" | "LATE" | "ABSENT"; signature: string };
type Payload = { providerId: string; clientId: string; groupId: string; moduleId: string; date: string; startTime: string; marks: (Mark & { enrolmentId: string })[]; label: string; error?: string };
const PREFIX = "pr-queue:";
const queue = (providerId: string) => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).map((k) => { try { return JSON.parse(localStorage.getItem(k)!) as Payload; } catch { return null; } }).filter((p): p is Payload => !!p && p.providerId === providerId);

// Locked registers wait on the phone until the server confirms them. The server ignores repeats.
export async function sendQueue(providerId: string) {
  let sent = 0;
  for (const p of queue(providerId)) {
    try {
      const r = await fetch("/api/registers", { method: "POST", redirect: "manual", headers: { "Content-Type": "application/json" }, body: JSON.stringify(p) });
      if (r.ok) { localStorage.removeItem(PREFIX + p.clientId); sent++; } else {
        const error = r.status === 401 ? "Sign in again to send this register." : ((await r.json().catch(() => null))?.error ?? "The server had a problem. It will try again.");
        localStorage.setItem(PREFIX + p.clientId, JSON.stringify({ ...p, error }));
      }
    } catch { break; /* no signal: keep it and try later */ }
  }
  dispatchEvent(new Event("pr-queue"));
  return sent;
}

export function QueueSender({ providerId }: { providerId: string }) {
  const [waiting, setWaiting] = useState<Payload[]>([]), router = useRouter();
  useEffect(() => {
    const show = () => setWaiting(queue(providerId)), go = () => sendQueue(providerId).then((n) => { if (n) router.refresh(); });
    show(); go();
    addEventListener("pr-queue", show); addEventListener("online", go);
    const t = setInterval(() => { if (queue(providerId).length) go(); }, 60000);
    return () => { removeEventListener("pr-queue", show); removeEventListener("online", go); clearInterval(t); };
  }, [providerId, router]);
  if (!waiting.length) return null;
  return <div className="notice" role="status">{waiting.map((p) => <div key={p.clientId}>{p.label} is saved on this phone. {p.error ?? "It will send when there is signal."} <button className="linkbtn" style={{ minHeight: 0, padding: 0 }} onClick={() => sendQueue(providerId).then(() => router.refresh())}>Try now</button></div>)}</div>;
}

export function RegisterForm({ providerId, groupId, groupName, modules, learners, today, start, time }: { providerId: string; groupId: string; groupName: string; modules: { id: string; name: string }[]; learners: { id: string; name: string }[]; today: string; start: string; time: string }) {
  const key = `pr-draft:${groupId}`, box = useRef<HTMLDialogElement>(null), router = useRouter();
  const [s, setS] = useState({ clientId: "", moduleId: modules[0].id, date: today, startTime: time, marks: {} as Record<string, Mark> });
  const [signing, setSigning] = useState<{ id: string; name: string } | null>(null), [png, setPng] = useState(""), [done, setDone] = useState("");
  // A half-finished register survives a refresh or a flat battery.
  useEffect(() => {
    let old = null;
    try { old = JSON.parse(localStorage.getItem(key) || "null"); } catch { /* start again */ }
    setS((x) => (old?.date === today && modules.some((m) => m.id === old.moduleId) ? old : { ...x, clientId: crypto.randomUUID() }));
  }, [key, today, modules]);
  useEffect(() => { if (s.clientId && !done) localStorage.setItem(key, JSON.stringify(s)); }, [s, key, done]);
  // Opens before the signature box measures itself. A closed dialog has no size, so the signature would be empty.
  useLayoutEffect(() => { if (signing && !box.current?.open) box.current?.showModal(); }, [signing]);
  const mark = (id: string): Mark => s.marks[id] ?? { status: "PRESENT", signature: "" };
  const set = (id: string, m: Partial<Mark>) => setS((x) => ({ ...x, marks: { ...x.marks, [id]: { ...(x.marks[id] ?? { status: "PRESENT", signature: "" }), ...m } } }));
  const here = learners.filter((l) => mark(l.id).status !== "ABSENT"), unsigned = here.filter((l) => !mark(l.id).signature);
  const next = signing && unsigned.find((l) => l.id !== signing.id);
  const lock = async () => {
    const p: Payload = { ...s, providerId, groupId, label: `The ${s.date} register for ${groupName}`, marks: learners.map((l) => ({ enrolmentId: l.id, ...mark(l.id), ...(mark(l.id).status === "ABSENT" ? { signature: "" } : {}) })) };
    try { localStorage.setItem(PREFIX + s.clientId, JSON.stringify(p)); } catch { return setDone("This phone’s storage is full, so the register is not saved. Free some space and lock it again."); }
    localStorage.removeItem(key);
    setDone("Register locked.");
    await sendQueue(providerId);
    if (!localStorage.getItem(PREFIX + s.clientId)) router.push(`/groups/${groupId}/registers`);
  };
  if (done) return <section className="card"><h2>{done}</h2><p>If it has not been sent yet, you will see a yellow message at the top. Keep this phone signed in until it goes.</p><Link href={`/groups/${groupId}/registers`}>All registers</Link></section>;
  return <section className="card"><div className="row"><h2>New register</h2><span className="tag">{here.length - unsigned.length} of {here.length} signed</span></div>
    <div className="fields"><label>Module<select value={s.moduleId} onChange={(e) => setS({ ...s, moduleId: e.target.value })}>{modules.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
      <label>Date<input type="date" value={s.date} min={start} max={today} onChange={(e) => e.target.value && setS({ ...s, date: e.target.value })} /></label><label>Start time<input type="time" value={s.startTime} onChange={(e) => e.target.value && setS({ ...s, startTime: e.target.value })} /></label></div>
    <ul className="list">{learners.map((l) => { const m = mark(l.id); return <li key={l.id} className="row"><b>{l.name}</b><div className="row">
      <div className="seg" role="group" aria-label={`Attendance for ${l.name}`}>{(["PRESENT", "LATE", "ABSENT"] as const).map((x) => <button key={x} type="button" aria-pressed={m.status === x} onClick={() => set(l.id, { status: x, ...(x === "ABSENT" ? { signature: "" } : {}) })}>{x[0] + x.slice(1).toLowerCase()}</button>)}</div>
      {m.status !== "ABSENT" && (m.signature ? <button type="button" className="linkbtn" aria-label={`Sign again for ${l.name}`} onClick={() => { setPng(""); setSigning(l); }}><img className="sig" src={m.signature} alt={`Signature of ${l.name}`} /></button> : <button type="button" className="btn" onClick={() => { setPng(""); setSigning(l); }}>Sign</button>)}
    </div></li>; })}</ul>
    <div className="row"><p>{unsigned.length ? `${unsigned.length} still to sign, or mark absent.` : "Everyone has signed."}</p><button className="btn main" disabled={!s.clientId || unsigned.length > 0} onClick={lock}>Lock register</button></div>
    {signing && <dialog ref={box} onClose={() => setSigning(null)} aria-labelledby="sign-title"><h2 id="sign-title">{signing.name}, sign with your finger</h2><SignaturePad key={signing.id} onChange={setPng} />
      <div className="row"><button type="button" className="btn" onClick={() => box.current!.close()}>Cancel</button><button type="button" className={next ? "btn" : "btn main"} disabled={!png} onClick={() => { set(signing.id, { signature: png }); box.current!.close(); }}>Save signature</button>
        {next && <button type="button" className="btn main" disabled={!png} onClick={() => { set(signing.id, { signature: png }); setPng(""); setSigning(next); }}>Save, next is {next.name.split(" ")[0]}</button>}</div></dialog>}
  </section>;
}
