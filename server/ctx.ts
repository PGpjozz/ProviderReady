import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Role } from "@prisma/client";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { TERMS_VERSION } from "../core/terms";
import { auth } from "./auth";
import { db, tenant, type Tx } from "./db";

export const PROVIDER_COOKIE = "pr_provider";
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");

export const getUser = cache(async () => {
  const s = await auth.api.getSession({ headers: await headers() });
  return s ? { id: s.user.id, name: s.user.name, email: s.user.email, twoStep: !!s.user.twoFactorEnabled, agreed: s.user.termsVersion === TERMS_VERSION } : null;
});
export async function requireUser() {
  const user = (await getUser()) ?? redirect("/sign-in");
  if (!user.agreed) redirect("/agree"); // New or changed terms
  return user;
}
export const myProviders = (userId: string) => db.$queryRaw<{ id: string; name: string }[]>`SELECT id, name FROM my_providers(${userId}::uuid)`;

export type Ctx = {
  user: { id: string; name: string; email: string; twoStep: boolean };
  providerId: string;
  providerName: string;
  providers: { id: string; name: string }[];
  paused: boolean; // Stopped by the people who run ProviderReady
  trialEnds: string | null;
  sample: boolean; // The made-up academy, not a real provider
  roles: Role[];
  isOwner: boolean;
  isAdmin: boolean; // Owner or administrator
  run: <T>(fn: (tx: Tx) => Promise<T>, timeout?: number) => Promise<T>;
};

// The provider always comes from the person's own memberships. The cookie only picks between them.
// Works for a paused provider too. Only the export, the paused page and deleting the provider may use it.
export const loadCtx = cache(async (): Promise<Ctx> => {
  const user = await requireUser();
  const providers = await myProviders(user.id);
  if (!providers.length) redirect("/setup");
  const wanted = (await cookies()).get(PROVIDER_COOKIE)?.value;
  const p = providers.find((x) => x.id === wanted) ?? providers[0];
  const { roles, sample, access } = await tenant(p.id, async (tx) => ({
    roles: (await tx.membership.findMany({ where: { userId: user.id, providerId: p.id }, select: { role: true } })).map((m) => m.role),
    sample: (await tx.provider.findUniqueOrThrow({ where: { id: p.id }, select: { sample: true } })).sample,
    access: (await tx.$queryRaw<{ status: string; trial_ends: string | null }[]>`SELECT * FROM provider_access(${p.id}::uuid)`)[0],
  }));
  const isOwner = roles.includes("OWNER");
  return { user, providerId: p.id, providerName: p.name, providers, paused: ["PAUSED", "ENDED"].includes(access?.status), trialEnds: access?.status === "TRIAL" ? access.trial_ends : null, sample, roles, isOwner, isAdmin: isOwner || roles.includes("ADMIN"), run: (fn, t) => tenant(p.id, fn, t) };
});

export async function getCtx() {
  const ctx = await loadCtx();
  if (ctx.paused) redirect("/paused");
  return ctx;
}

export async function adminCtx() {
  const ctx = await getCtx();
  if (!ctx.isAdmin) notFound();
  return ctx;
}

// Owners and administrators see every group. Others see only the groups they are assigned to.
export const groupFilter = (ctx: Ctx) => (ctx.isAdmin ? {} : { staff: { some: { userId: ctx.user.id } } });

export async function groupRoles(ctx: Ctx, tx: Tx, groupId: string) {
  const staff = await tx.groupStaff.findMany({ where: { groupId, userId: ctx.user.id } });
  // A role on a group counts only while the person still holds that role at the provider.
  const has = (r: Role) => ctx.roles.includes(r) && staff.some((s) => s.role === r);
  return { any: ctx.isAdmin || staff.some((s) => ctx.roles.includes(s.role)), register: ctx.isAdmin || has("FACILITATOR"), assess: has("ASSESSOR"), moderate: has("MODERATOR") };
}

export const audit = (tx: Tx, ctx: Ctx, action: string, entityId = "") =>
  tx.auditEvent.create({ data: { providerId: ctx.providerId, userId: ctx.user.id, who: ctx.user.name, action, entityId } });

export async function staffNames(tx: Tx) {
  const m = await tx.membership.findMany({ include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: "asc" } });
  return m.map((x) => ({ membershipId: x.id, userId: x.userId, role: x.role, name: x.user.name, email: x.user.email }));
}
