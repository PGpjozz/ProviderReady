"use client";
import { createAuthClient } from "better-auth/react";
import { useState, type FormEvent } from "react";

const client = createAuthClient();
type Mode = "in" | "up" | "forgot" | "reset";

export function AuthForm({ mode, next = "/", token = "" }: { mode: Mode; next?: string; token?: string }) {
  const [error, setError] = useState(""), [done, setDone] = useState(""), [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true); setError("");
    const f = new FormData(e.currentTarget), v = (k: string) => String(f.get(k) ?? "").trim(), email = v("email").toLowerCase(), password = String(f.get("password") ?? "");
    const r = await (mode === "in" ? client.signIn.email({ email, password }) : mode === "up" ? client.signUp.email({ name: v("name"), email, password })
      : mode === "forgot" ? client.requestPasswordReset({ email, redirectTo: "/reset-password" }) : client.resetPassword({ newPassword: password, token })).catch(() => ({ error: { status: 0, code: "", message: "" } }));
    setBusy(false);
    if (r.error) return setError(r.error.status === 0 ? "No connection. Try again." : r.error.status === 429 ? "Too many tries. Wait a minute, then try again."
      : r.error.code?.startsWith("USER_ALREADY_EXISTS") ? "This email already has an account. Sign in instead." : r.error.code === "INVALID_TOKEN" ? "This link has expired. Ask for a new one."
      : mode === "in" ? "The email or password is not correct." : r.error.message || "That didn’t work. Try again.");
    if (mode === "forgot") return setDone("If this email has an account, a reset link is on its way.");
    location.href = mode === "reset" ? "/sign-in" : next;
  };
  if (done) return <p className="ok">{done}</p>;
  return <form className="form" onSubmit={submit}>
    {mode === "up" && <label>Your name<input name="name" required maxLength={100} autoComplete="name" /></label>}
    {mode !== "reset" && <label>Email<input name="email" type="email" required autoComplete="email" /></label>}
    {mode !== "forgot" && <label>{mode === "in" ? "Password" : "Choose a password, at least 10 characters"}<input name="password" type="password" required minLength={mode === "in" ? 1 : 10} maxLength={128} autoComplete={mode === "in" ? "current-password" : "new-password"} /></label>}
    {error && <p className="err" role="alert">{error}</p>}
    <button className="btn main" disabled={busy}>{busy ? "One moment" : { in: "Sign in", up: "Create account", forgot: "Send reset link", reset: "Save password" }[mode]}</button>
  </form>;
}

export function SignOut() {
  const [warn, setWarn] = useState(false);
  const go = async () => {
    const waiting = Object.keys(localStorage).some((k) => k.startsWith("pr-queue:"));
    if (waiting && !warn) return setWarn(true);
    Object.keys(localStorage).filter((k) => k.startsWith("pr-")).forEach((k) => localStorage.removeItem(k));
    await client.signOut();
    location.href = "/sign-in";
  };
  return <button className="linkbtn" onClick={go}>{warn ? "Registers not sent yet will be lost. Sign out anyway" : "Sign out"}</button>;
}
