"use server";
import { revalidatePath } from "next/cache";
import { todayInSA } from "../core/calendar";
import { realDate } from "../core/qcto";
import type { Result } from "./actions";
import type { Tx } from "./db";
import { platformCtx } from "./platform";

const text = (f: FormData, k: string, max = 100) => { const v = f.get(k); return typeof v === "string" ? v.trim().slice(0, max) : ""; };
const uid = (f: FormData) => { const v = text(f, "id"); return /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v) ? v : "00000000-0000-0000-0000-000000000000"; };
const whole = (s: string) => (/^\d{1,7}$/.test(s) && +s <= 1000000 ? +s : null);
const dateOk = (d: string) => realDate(d) && d >= "2020-01-01" && d <= "2099-12-31";
const GONE: Result = { error: "This customer was not found. Go back and open it again." };
async function act(fn: (tx: Tx, who: string) => Promise<Result>) {
  const { user, run } = await platformCtx(), r = await run((tx) => fn(tx, user.name));
  if (!r?.error) revalidatePath("/customers", "layout");
  return r;
}
const open = (tx: Tx, id: string) => tx.customer.findFirst({ where: { id, status: { not: "ENDED" } } });

export async function saveCustomer(_: Result, f: FormData) {
  const p = text(f, "price"), price = p ? whole(p) : null, trialEnds = text(f, "trialEnds") || null;
  if (p && price === null) return { error: "Type the price as whole rand, such as 1799." };
  if (trialEnds && !dateOk(trialEnds)) return { error: "Check the trial date." };
  return act(async (tx) => {
    const c = await open(tx, uid(f));
    if (!c) return GONE;
    await tx.customer.update({ where: { id: c.id }, data: { price, trialEnds, contactName: text(f, "contactName"), phone: text(f, "phone", 30), notes: text(f, "notes", 2000) } });
    return { ok: "Saved." };
  });
}

export async function addPayment(_: Result, f: FormData) {
  const amount = whole(text(f, "amount")), date = text(f, "date"), paidUntil = text(f, "paidUntil");
  if (!amount) return { error: "Type the amount as whole rand, such as 1799." };
  if (!dateOk(date) || date > todayInSA()) return { error: "The date received can’t be in the future." };
  if (!dateOk(paidUntil) || paidUntil < date) return { error: "Paid until must be after the date received." };
  return act(async (tx, who) => {
    const c = await open(tx, uid(f));
    if (!c) return GONE;
    await tx.payment.create({ data: { customerId: c.id, amount, date, paidUntil, reference: text(f, "reference"), recordedBy: who } });
    // A late entry for an earlier month must not move the date back.
    await tx.customer.update({ where: { id: c.id }, data: { status: "ACTIVE", paidUntil: c.paidUntil && c.paidUntil > paidUntil ? c.paidUntil : paidUntil } });
    return { ok: c.status === "PAUSED" ? "Payment saved, and access is on again." : "Payment saved." };
  });
}

export async function deletePayment(_: Result, f: FormData) {
  return act(async (tx) => {
    const p = await tx.payment.findUnique({ where: { id: uid(f) } }), c = p && (await open(tx, p.customerId));
    if (!p || !c) return GONE;
    await tx.payment.delete({ where: { id: p.id } });
    const last = await tx.payment.aggregate({ where: { customerId: c.id }, _max: { paidUntil: true } });
    await tx.customer.update({ where: { id: c.id }, data: { paidUntil: last._max.paidUntil } });
    return { ok: "Deleted." };
  });
}

export async function setAccess(_: Result, f: FormData) {
  return act(async (tx) => {
    const c = await open(tx, uid(f));
    if (!c) return GONE;
    await tx.customer.update({ where: { id: c.id }, data: { status: text(f, "to") === "off" ? "PAUSED" : c.paidUntil ? "ACTIVE" : "TRIAL" } });
    return { ok: text(f, "to") === "off" ? "Paused." : "Access is on." };
  });
}
