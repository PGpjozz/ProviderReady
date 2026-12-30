"use client";
import { useActionState, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { Result } from "../server/actions";

type Action = (prev: Result, f: FormData) => Promise<Result>;

// Photos are made smaller on the phone, so uploads use less data.
async function shrink(file: File) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 400000) return file;
  const img = await createImageBitmap(file), k = Math.min(1, 1800 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.82));
  return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
}

export function ActionForm({ action, button, busy = "Saving", children, className = "form", confirm, plain, second, reset }: { action: Action; button: string; busy?: string; children?: ReactNode; className?: string; confirm?: string; plain?: boolean; second?: boolean; reset?: boolean }) {
  const form = useRef<HTMLFormElement>(null);
  const [state, run, pending] = useActionState<Result, FormData>(async (prev, f) => {
    try {
      const file = f.get("file");
      if (file instanceof File && file.size) { const small = await shrink(file).catch(() => file); if (small.size > 4 * 1024 * 1024) return { error: "This file is larger than 4 MB. Make it smaller and try again." }; f.set("file", small); }
      return await action(prev, f);
    } catch (e) {
      if (typeof (e as { digest?: unknown })?.digest === "string" && String((e as { digest: string }).digest).startsWith("NEXT_")) throw e;
      return { error: "That didn’t save. Check your connection and try again." };
    }
  }, null);
  useEffect(() => { if (reset && state?.ok) form.current?.reset(); }, [state, reset]);
  const [asking, setAsking] = useState(false);
  // onSubmit keeps what was typed when there is an error; React would otherwise clear the form.
  return <form ref={form} className={className} onSubmit={(e) => {
    e.preventDefault();
    if (confirm && !asking) return setAsking(true);
    setAsking(false);
    const f = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    import("react").then(({ startTransition }) => startTransition(() => run(f)));
  }}>
    {children}
    {asking && <p className="warn">{confirm}</p>}
    <button className={plain && !asking ? "linkbtn" : asking || second ? "btn" : "btn main"} disabled={pending}>{pending ? busy : asking ? `Yes, ${button.toLowerCase()}` : button}</button>
    {state?.error && <p className="err" role="alert">{state.error}</p>}
    {state?.ok && <p className="ok" role="status">{state.ok}</p>}
    {state?.link && <ShareLink link={state.link} />}
  </form>;
}

export function ShareLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  return <div className="share"><span className="small">{link}</span><div className="row" style={{ justifyContent: "flex-start" }}>
    <button type="button" className="btn" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}>{copied ? "Copied" : "Copy link"}</button>
    <a className="btn" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(link)}`}>Share on WhatsApp</a>
  </div></div>;
}

export function SignaturePad({ onChange }: { onChange: (png: string) => void }) {
  const pad = useRef<HTMLCanvasElement>(null), drawing = useRef(false);
  useEffect(() => { const c = pad.current!; c.width = c.clientWidth; c.height = c.clientHeight; }, []);
  const draw = (e: PointerEvent<HTMLCanvasElement>, first: boolean) => {
    if (first) { drawing.current = true; e.currentTarget.setPointerCapture(e.pointerId); }
    if (!drawing.current) return;
    const ctx = pad.current!.getContext("2d")!, x = e.nativeEvent.offsetX, y = e.nativeEvent.offsetY;
    ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.strokeStyle = "#14363b";
    if (first) { ctx.beginPath(); ctx.moveTo(x, y); } else { ctx.lineTo(x, y); ctx.stroke(); }
  };
  const end = () => { if (drawing.current) { drawing.current = false; onChange(pad.current!.toDataURL()); } };
  return <div><canvas ref={pad} aria-label="Signature box" onPointerDown={(e) => draw(e, true)} onPointerMove={(e) => draw(e, false)} onPointerUp={end} onPointerCancel={end} />
    <button type="button" className="linkbtn" onClick={() => { const c = pad.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); onChange(""); }}>Clear and sign again</button></div>;
}

export function MentorForm({ action, token }: { action: Action; token: string }) {
  const [signature, setSignature] = useState(""), [back, setBack] = useState(false);
  return <ActionForm action={action} button={back ? "Return the entries" : "Sign all entries"}>
    <input type="hidden" name="token" value={token} /><input type="hidden" name="signature" value={signature} /><input type="hidden" name="decision" value={back ? "return" : "sign"} />
    <div className="seg" role="group" aria-label="Your decision"><button type="button" aria-pressed={!back} onClick={() => setBack(false)}>I agree</button><button type="button" aria-pressed={back} onClick={() => setBack(true)}>Something is wrong</button></div>
    {back ? <label>What must change?<textarea name="note" required maxLength={500} /></label> : <div><p><b>Sign with your finger</b></p><SignaturePad onChange={setSignature} /></div>}
  </ActionForm>;
}

// Starts open or closed, then only the person changes it. Saving inside it must not close it.
export function Fold({ title, start, children }: { title: string; start: boolean; children: ReactNode }) {
  const [open] = useState(start);
  return <details open={open}><summary>{title}</summary>{children}</details>;
}
