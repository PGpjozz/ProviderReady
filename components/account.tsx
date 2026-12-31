"use client";
import { createAuthClient } from "better-auth/react";
import { twoFactorClient } from "better-auth/client/plugins";
import { useState, type FormEvent, type ReactNode } from "react";
import { renderSVG } from "uqr";

const client = createAuthClient({ plugins: [twoFactorClient()] });
type Reply = { data?: unknown; error?: { status?: number; code?: string; message?: string } | null };
const lost: Reply = { error: { status: 0 } };
const explain = (e: NonNullable<Reply["error"]>) => e.status === 0 ? "No connection. Try again." : e.status === 429 || e.code?.includes("LOCKED") || e.code?.includes("TOO_MANY") ? "Too many tries. Wait a few minutes, then try again."
  : e.code === "INVALID_PASSWORD" ? "The password is not correct." : e.code === "INVALID_CODE" || e.code === "INVALID_BACKUP_CODE" ? "That code is not correct. Use the newest code in the app." : e.code === "INVALID_TWO_FACTOR_COOKIE" ? "This took too long. Sign in again." : e.message || "That didn’t work. Try again.";

function Ask({ button, send, children, plain }: { button: string; send: (f: FormData) => Promise<Reply>; children: ReactNode; plain?: boolean }) {
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setError("");
    const r = await send(new FormData(e.currentTarget)).catch(() => lost);
    setBusy(false);
    if (r.error) setError(explain(r.error));
  };
  return <form className="form" onSubmit={submit}>{children}{error && <p className="err" role="alert">{error}</p>}<button className={plain ? "btn" : "btn main"} disabled={busy}>{busy ? "One moment" : button}</button></form>;
}
const Password = ({ label = "Your password", name = "password" }) => <label>{label}<input name={name} type="password" required maxLength={128} autoComplete="current-password" /></label>;

// The second step when signing in.
export function CodeStep({ next }: { next: string }) {
  return <Ask button="Sign in" send={async (f) => {
    const typed = String(f.get("code") ?? "").replace(/\s/g, ""), trustDevice = f.get("trust") === "on";
    const r: Reply = /^\d{6}$/.test(typed) ? await client.twoFactor.verifyTotp({ code: typed, trustDevice }) : await client.twoFactor.verifyBackupCode({ code: typed, trustDevice });
    if (!r.error) location.href = next;
    return r;
  }}><label>Code from your authenticator app, or a backup code<input name="code" required autoFocus autoComplete="one-time-code" maxLength={20} /></label>
    <label className="check"><input type="checkbox" name="trust" /><span>Don’t ask on this device for 30 days</span></label></Ask>;
}

function Codes({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);
  return <><p><b>Save these backup codes.</b> Each one works once if you lose your phone. Nobody can show them to you again.</p><pre className="codes">{codes.join("\n")}</pre>
    <div className="row" style={{ justifyContent: "flex-start" }}><button type="button" className="btn" onClick={() => navigator.clipboard.writeText(codes.join("\n")).then(() => setCopied(true))}>{copied ? "Copied" : "Copy codes"}</button><button type="button" className="btn main" onClick={() => location.reload()}>I saved them</button></div></>;
}

export function TwoStep({ on }: { on: boolean }) {
  const [setup, setSetup] = useState<{ uri: string; codes: string[] } | null>(null), [codes, setCodes] = useState<string[] | null>(null);
  if (codes) return <Codes codes={codes} />;
  if (on) return <><p className="ok">Two-step sign-in is on.</p>
    <details><summary>Get new backup codes</summary><Ask button="Make new codes" plain send={async (f) => { const r = await client.twoFactor.generateBackupCodes({ password: String(f.get("password")) }); if (r.data) setCodes(r.data.backupCodes); return r; }}><p>Your old codes stop working.</p><Password /></Ask></details>
    <details><summary>Turn it off</summary><Ask button="Turn off two-step sign-in" plain send={async (f) => { const r = await client.twoFactor.disable({ password: String(f.get("password")) }); if (!r.error) location.reload(); return r; }}><Password /></Ask></details></>;
  if (!setup) return <Ask button="Turn on two-step sign-in" send={async (f) => {
    const r = await client.twoFactor.enable({ password: String(f.get("password")) }), d = r.data as { totpURI?: string; backupCodes?: string[] } | null;
    if (d?.totpURI) setSetup({ uri: d.totpURI, codes: d.backupCodes ?? [] });
    return r;
  }}><p>After your password, you also type a code from an app on your phone, such as Google Authenticator. A stolen password alone then opens nothing.</p><Password /></Ask>;
  const key = new URL(setup.uri).searchParams.get("secret") ?? "";
  return <Ask button="Check the code" send={async (f) => { const r = await client.twoFactor.verifyTotp({ code: String(f.get("code")).replace(/\s/g, "") }); if (!r.error) setCodes(setup.codes); return r; }}>
    <p>1. Add ProviderReady to your authenticator app.</p>
    <a className="btn" href={setup.uri}>Open my authenticator app</a>
    <img src={`data:image/svg+xml,${encodeURIComponent(renderSVG(setup.uri))}`} width="200" height="200" alt="QR code for your authenticator app" />
    <p className="small">Using another device? Scan the square, or type this key: <code className="key">{key}</code></p>
    <label>2. Type the 6-digit code it shows<input name="code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" /></label></Ask>;
}

export function ChangePassword() {
  const [done, setDone] = useState(false);
  if (done) return <p className="ok" role="status">Password changed. Other devices are signed out.</p>;
  return <Ask button="Change password" plain send={async (f) => { const r = await client.changePassword({ currentPassword: String(f.get("password")), newPassword: String(f.get("new")), revokeOtherSessions: true }); if (!r.error) setDone(true); return r; }}>
    <Password label="Your password now" /><label>New password, at least 10 characters<input name="new" type="password" required minLength={10} maxLength={128} autoComplete="new-password" /></label></Ask>;
}
