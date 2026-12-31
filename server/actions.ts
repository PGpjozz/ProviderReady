"use server";
import type { Role, SubmissionStatus } from "@prisma/client";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { dueDate, todayInSA } from "../core/calendar";
import { FIELDS, RULES, blankLearner, checkGroup, checkGroupInfo, fieldOf, qctoFileName, realDate, rowFor, type FieldKey, type Learner } from "../core/qcto";
import { parseModules } from "../core/modules";
import { DOCS, docType } from "../core/readiness";
import { TERMS_VERSION } from "../core/terms";
import { appUrlBase, auth } from "./auth";
import { PROVIDER_COOKIE, audit, getCtx, getUser, groupRoles, hash, loadCtx, myProviders, newToken, requireUser, type Ctx } from "./ctx";
import { db, tenant, type Tx } from "./db";
import { emailOn, sendEmail } from "./email";
import { buildEnrolmentFile, findHeadings, loadBook } from "./excel";
import { fillSample } from "./sample";
import { MAX_FILE, saveFile, saveUpload } from "./files";

export type Result = { error?: string; ok?: string; link?: string } | null;
const NO: Result = { error: "You don’t have permission to do this. Ask the owner to change your role." };
const GONE: Result = { error: "This item was not found. Go back and open it again." };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (f: FormData, k: string, max = 200) => { const v = f.get(k); return typeof v === "string" ? v.trim().slice(0, max) : ""; };
const uid = (f: FormData, k: string) => { const v = text(f, k); return UUID.test(v) ? v : "00000000-0000-0000-0000-000000000000"; };
const duplicate = (e: unknown) => (e as { code?: string })?.code === "P2002";
const inRange = (d: string) => realDate(d) && d >= "2020-01-01" && d <= "2099-12-31";
const setProvider = async (id: string) => (await cookies()).set(PROVIDER_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 31536000 });

// Owners and administrators only.
async function asAdmin(fn: (ctx: Ctx, tx: Tx) => Promise<Result>, paths = "/"): Promise<Result> {
  const ctx = await getCtx();
  if (!ctx.isAdmin) return NO;
  const r = await ctx.run((tx) => fn(ctx, tx));
  if (!r?.error) revalidatePath(paths, "layout");
  return r;
}

// ---- Provider and setup ----
export async function createProvider(_: Result, f: FormData): Promise<Result> {
  const user = await requireUser();
  const name = text(f, "name"), number = text(f, "number"), sdp = text(f, "sdp"), campus = text(f, "campus");
  if (!name || !number || !campus) return { error: "Fill in the provider name, accreditation number and campus." };
  if ((await myProviders(user.id)).length >= 10) return { error: "You already belong to 10 providers." };
  const [{ id }] = await db.$queryRaw<{ id: string }[]>`SELECT create_provider(${name}, ${number}, ${sdp}, ${user.id}::uuid) AS id`;
  await tenant(id, async (tx) => {
    await tx.campus.create({ data: { providerId: id, name: campus } });
    await tx.auditEvent.create({ data: { providerId: id, userId: user.id, who: user.name, action: "Created the provider" } });
  });
  await setProvider(id);
  redirect("/");
}

export async function switchProvider(f: FormData) {
  const user = await requireUser(), id = uid(f, "id");
  if ((await myProviders(user.id)).some((p) => p.id === id)) await setProvider(id);
  redirect("/");
}

export async function saveProvider(_: Result, f: FormData) {
  return asAdmin(async (ctx, tx) => {
    const name = text(f, "name"), accreditationNumber = text(f, "number"), sdpCode = text(f, "sdp"), attendanceTarget = Number(text(f, "target"));
    if (!name || !accreditationNumber) return { error: "The name and accreditation number can’t be empty." };
    if (!Number.isInteger(attendanceTarget) || attendanceTarget < 1 || attendanceTarget > 100) return { error: "The attendance target must be a whole number from 1 to 100." };
    await tx.provider.update({ where: { id: ctx.providerId }, data: { name, accreditationNumber, sdpCode, attendanceTarget } });
    await audit(tx, ctx, "Changed the provider details");
    return { ok: "Saved." };
  });
}

export async function uploadTemplate(_: Result, f: FormData) {
  return asAdmin(async (ctx, tx) => {
    const file = f.get("file");
    let found = null;
    try { if (file instanceof File && file.size <= MAX_FILE) found = findHeadings(await loadBook(new Uint8Array(await file.arrayBuffer()))); } catch { /* not a readable workbook */ }
    if (!found) return { error: "This doesn’t look like the QCTO learner template. It needs its heading row, with columns A to AQ in the original order." };
    const up = await saveUpload(tx, ctx.providerId, file, /spreadsheetml/);
    if (!up.id) return { error: up.error };
    await tx.provider.update({ where: { id: ctx.providerId }, data: { templateFileId: up.id } });
    await audit(tx, ctx, "Uploaded a new QCTO template", up.id);
    return { ok: `Template saved. The headings are in row ${found.row} of the sheet “${found.sheet.name}”.` };
  });
}

export async function addCampus(_: Result, f: FormData) {
  return asAdmin(async (ctx, tx) => {
    const name = text(f, "name");
    if (!name) return { error: "Give the campus a name." };
    await tx.campus.create({ data: { providerId: ctx.providerId, name, address: text(f, "address") } });
    await audit(tx, ctx, `Added campus ${name}`);
    return { ok: "Campus added." };
  });
}

export async function addProgramme(_: Result, f: FormData): Promise<Result> {
  const title = text(f, "title"), qualificationId = text(f, "code"), accreditedUntil = text(f, "until");
  if (!title || !/^\d{3,9}$/.test(qualificationId)) return { error: "Add the title and the SAQA qualification ID, using digits only." };
  if (accreditedUntil && !inRange(accreditedUntil)) return { error: "Check the accreditation end date." };
  try {
    return await asAdmin(async (ctx, tx) => {
      await tx.programme.create({ data: { providerId: ctx.providerId, title, qualificationId, accreditedUntil } });
      await audit(tx, ctx, `Added qualification ${title}`);
      return { ok: "Qualification added. Now add its modules." };
    });
  } catch (e) { if (duplicate(e)) return { error: "This qualification ID is already on your list." }; throw e; }
}

export async function addModule(_: Result, f: FormData): Promise<Result> {
  const code = text(f, "code", 40), title = text(f, "title");
  if (!code || !title) return { error: "Add the module code and title." };
  try {
    return await asAdmin(async (ctx, tx) => {
      const programme = await tx.programme.findUnique({ where: { id: uid(f, "programmeId") } });
      if (!programme) return GONE;
      await tx.module.create({ data: { providerId: ctx.providerId, programmeId: programme.id, code, title, workplace: f.get("workplace") === "on" } });
      await audit(tx, ctx, `Added module ${code} to ${programme.title}`);
      return { ok: "Module added." };
    });
  } catch (e) { if (duplicate(e)) return { error: "This module code is already on the list." }; throw e; }
}

export async function addModules(_: Result, f: FormData): Promise<Result> {
  const { good, bad } = parseModules(text(f, "list", 40000));
  if (!good.length) return { error: "No modules were found. Put one on each line, with the code first: KM-01 Health and safety." };
  if (good.length > 200) return { error: "Add up to 200 modules at a time." };
  return asAdmin(async (ctx, tx) => {
    const p = await tx.programme.findUnique({ where: { id: uid(f, "programmeId") }, include: { modules: { select: { code: true } } } });
    if (!p) return GONE;
    const have = new Set(p.modules.map((m) => m.code.toLowerCase())), fresh = good.filter((m) => !have.has(m.code.toLowerCase()));
    await tx.module.createMany({ data: fresh.map((m) => ({ ...m, providerId: ctx.providerId, programmeId: p.id })), skipDuplicates: true });
    if (fresh.length) await audit(tx, ctx, `Added ${fresh.length} modules to ${p.title}`);
    return { ok: [`${fresh.length} added.`, good.length > fresh.length && `${good.length - fresh.length} were already on the list.`, bad.length && `These lines have no module code, so they were skipped: ${bad.slice(0, 3).map((b) => `“${b}”`).join(", ")}${bad.length > 3 ? ` and ${bad.length - 3} more` : ""}.`].filter(Boolean).join(" ") };
  });
}

export async function editProgramme(_: Result, f: FormData): Promise<Result> {
  const title = text(f, "title"), qualificationId = text(f, "code"), accreditedUntil = text(f, "until");
  if (!title || !/^\d{3,9}$/.test(qualificationId)) return { error: "Add the title and the SAQA qualification ID, using digits only." };
  if (accreditedUntil && !inRange(accreditedUntil)) return { error: "Check the accreditation end date." };
  try {
    return await asAdmin(async (ctx, tx) => {
      const n = await tx.programme.updateMany({ where: { id: uid(f, "id") }, data: { title, qualificationId, accreditedUntil } });
      if (!n.count) return GONE;
      await audit(tx, ctx, `Changed qualification ${title}`);
      return { ok: "Saved." };
    });
  } catch (e) { if (duplicate(e)) return { error: "This qualification ID is already on your list." }; throw e; }
}

export async function editModule(_: Result, f: FormData): Promise<Result> {
  const code = text(f, "code", 40), title = text(f, "title");
  if (!code || !title) return { error: "Add the module code and title." };
  try {
    return await asAdmin(async (ctx, tx) => {
      const n = await tx.module.updateMany({ where: { id: uid(f, "id") }, data: { code, title, workplace: f.get("workplace") === "on" } });
      if (!n.count) return GONE;
      await audit(tx, ctx, `Changed module ${code}`);
      return { ok: "Saved." };
    });
  } catch (e) { if (duplicate(e)) return { error: "This module code is already on the list." }; throw e; }
}

export async function editCampus(_: Result, f: FormData): Promise<Result> {
  return asAdmin(async (ctx, tx) => {
    const name = text(f, "name");
    if (!name) return { error: "Give the campus a name." };
    if (!(await tx.campus.updateMany({ where: { id: uid(f, "id") }, data: { name, address: text(f, "address") } })).count) return GONE;
    await audit(tx, ctx, `Changed campus ${name}`);
    return { ok: "Saved." };
  });
}

// Setup items can be deleted only while nothing uses them. The database refuses the rest.
export async function deleteItem(_: Result, f: FormData): Promise<Result> {
  const kind = text(f, "kind"), id = uid(f, "id");
  try {
    return await asAdmin(async (ctx, tx) => {
      let name = "";
      if (kind === "module") name = (await tx.module.delete({ where: { id } })).title;
      else if (kind === "campus") name = (await tx.campus.delete({ where: { id } })).name;
      else if (kind === "programme") {
        if (await tx.group.count({ where: { programmeId: id } })) return { error: "A group uses this qualification, so it can’t be deleted." };
        await tx.module.deleteMany({ where: { programmeId: id } });
        name = (await tx.programme.delete({ where: { id } })).title;
      } else if (kind === "invite" && ctx.isOwner) name = `the invitation for ${(await tx.invite.delete({ where: { id } })).name}`;
      else return NO;
      await audit(tx, ctx, `Deleted ${kind === "invite" ? "" : `${kind === "programme" ? "qualification" : kind} `}${name}`);
      return { ok: "Deleted." };
    });
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P2003") return { error: "Records already use this, so it can’t be deleted." };
    if (code === "P2025") return GONE;
    throw e;
  }
}

// ---- Sample academy ----
export async function openSample(_: Result): Promise<Result> {
  const user = await requireUser();
  const id = await db.$transaction(async (tx) => {
    const [s] = await tx.$queryRaw<{ provider: string; facilitator: string; assessor: string; moderator: string; fresh: boolean }[]>`SELECT * FROM create_sample_provider(${user.id}::uuid)`;
    if (s.fresh) {
      await tx.$executeRaw`SELECT set_config('app.provider_id', ${s.provider}, true)`;
      await fillSample(tx, s.provider, { me: user.id, facilitator: s.facilitator, assessor: s.assessor, moderator: s.moderator });
    }
    return s.provider;
  }, { timeout: 45000, maxWait: 10000 });
  await setProvider(id);
  redirect("/");
}

export async function deleteSample(_: Result): Promise<Result> {
  const ctx = await getCtx();
  if (!ctx.sample || !ctx.isOwner) return NO;
  await db.$queryRaw`SELECT delete_sample_provider(${ctx.providerId}::uuid, ${ctx.user.id}::uuid)`;
  (await cookies()).delete(PROVIDER_COOKIE);
  redirect("/");
}

// Asks for the password again before something that can't be undone.
async function passwordOk(f: FormData) {
  const password = f.get("password");
  if (typeof password !== "string" || !password) return false;
  return auth.api.verifyPassword({ body: { password }, headers: await headers() }).then(() => true, () => false);
}

export async function deleteProvider(_: Result, f: FormData): Promise<Result> {
  const ctx = await loadCtx();
  if (ctx.sample || !ctx.isOwner) return NO;
  if (text(f, "name") !== ctx.providerName) return { error: "The name does not match. Type it exactly as shown." };
  if (!(await passwordOk(f))) return { error: "The password is not correct." };
  const [{ done }] = await db.$queryRaw<{ done: boolean }[]>`SELECT delete_provider(${ctx.providerId}::uuid, ${ctx.user.id}::uuid) AS done`;
  if (!done) return NO;
  (await cookies()).delete(PROVIDER_COOKIE);
  redirect("/");
}

// ---- Your account ----
export async function agreeToTerms(_: Result, f: FormData): Promise<Result> {
  const user = (await getUser()) ?? redirect("/sign-in");
  if (f.get("agree") !== "on") return { error: "Tick the box to go on." };
  await db.user.update({ where: { id: user.id }, data: { termsVersion: TERMS_VERSION, termsAcceptedAt: new Date() } });
  redirect("/");
}

export async function deleteAccount(_: Result, f: FormData): Promise<Result> {
  const user = (await getUser()) ?? redirect("/sign-in");
  if (!(await passwordOk(f))) return { error: "The password is not correct." };
  const [{ done }] = await db.$queryRaw<{ done: boolean }[]>`SELECT delete_account(${user.id}::uuid) AS done`;
  if (!done) return { error: "You are the only owner of a provider. Delete that provider, or invite another owner, first." };
  (await cookies()).delete(PROVIDER_COOKIE);
  redirect("/sign-in");
}

// ---- Staff ----
export async function inviteStaff(_: Result, f: FormData): Promise<Result> {
  const ctx = await getCtx();
  if (!ctx.isOwner) return NO;
  const name = text(f, "name"), role = text(f, "role") as Role, email = text(f, "email");
  if (!name || !["OWNER", "ADMIN", "FACILITATOR", "ASSESSOR", "MODERATOR"].includes(role)) return { error: "Add a name and choose a role." };
  const token = newToken(), link = `${appUrlBase()}/invite/${token}`;
  await ctx.run(async (tx) => {
    await tx.invite.create({ data: { providerId: ctx.providerId, name, role, tokenHash: hash(token), expiresAt: new Date(Date.now() + 7 * 86400000) } });
    await audit(tx, ctx, `Invited ${name} as ${role.toLowerCase()}`);
  });
  const sent = !!email && (await sendEmail([email], `${ctx.providerName} invited you to ProviderReady`, `Hello ${name}\n\n${ctx.user.name} invited you to join ${ctx.providerName} on ProviderReady.\n\n${link}\n\nThe link works once and expires in 7 days.`));
  revalidatePath("/settings");
  return { ok: sent ? "Invitation emailed. You can also share this link." : `Send this link to ${name}. It works once and expires in 7 days.`, link };
}

export async function addMyRole(_: Result, f: FormData): Promise<Result> {
  const ctx = await getCtx(), role = text(f, "role") as Role;
  if (!ctx.isOwner) return NO;
  if (!["FACILITATOR", "ASSESSOR", "MODERATOR"].includes(role)) return { error: "Choose a role." };
  if (ctx.roles.includes(role)) return { error: "You already have this role." };
  await ctx.run(async (tx) => {
    await tx.membership.create({ data: { providerId: ctx.providerId, userId: ctx.user.id, role } });
    await audit(tx, ctx, `Took the ${role.toLowerCase()} role`);
  });
  revalidatePath("/", "layout");
  return { ok: "Role added. Assign yourself to a group on its Staff tab." };
}

export async function removeRole(_: Result, f: FormData): Promise<Result> {
  const ctx = await getCtx();
  if (!ctx.isOwner) return NO;
  const r = await ctx.run(async (tx): Promise<Result> => {
    const m = await tx.membership.findUnique({ where: { id: uid(f, "id") }, include: { user: true } });
    if (!m || m.providerId !== ctx.providerId) return GONE;
    // Lock the owner rows so two owners can't remove each other at the same moment.
    const owners = await tx.$queryRaw<unknown[]>`SELECT "id" FROM "Membership" WHERE "providerId" = ${ctx.providerId}::uuid AND "role" = 'OWNER' FOR UPDATE`;
    if (m.role === "OWNER" && owners.length < 2) return { error: "You need at least one owner. Invite another owner first." };
    await tx.membership.delete({ where: { id: m.id } });
    await tx.groupStaff.deleteMany({ where: { userId: m.userId, role: m.role } });
    await audit(tx, ctx, `Removed ${m.user.name} as ${m.role.toLowerCase()}`);
    return { ok: "Removed." };
  });
  revalidatePath("/", "layout");
  return r;
}

// ---- Groups ----
export async function createGroup(_: Result, f: FormData): Promise<Result> {
  const name = text(f, "name", 80), startDate = text(f, "start"), endDate = text(f, "end");
  if (!name) return { error: "Give the group a name." };
  if (!inRange(startDate) || !inRange(endDate) || endDate <= startDate) return { error: "The end date must be after the start date." };
  let id = "";
  const r = await asAdmin(async (ctx, tx) => {
    const [p, c] = [await tx.programme.findUnique({ where: { id: uid(f, "programmeId") } }), await tx.campus.findUnique({ where: { id: uid(f, "campusId") } })];
    if (!p || !c) return { error: "Choose a qualification and a campus." };
    id = (await tx.group.create({ data: { providerId: ctx.providerId, programmeId: p.id, campusId: c.id, name, startDate, endDate, dueDate: dueDate(startDate) } })).id;
    await audit(tx, ctx, `Added group ${name}`, id);
    return null;
  });
  if (r?.error) return r;
  redirect(`/groups/${id}`);
}

export async function saveGroup(_: Result, f: FormData): Promise<Result> {
  const name = text(f, "name", 80), startDate = text(f, "start"), endDate = text(f, "end"), closed = f.get("closed") === "on";
  if (!name || !inRange(startDate) || !inRange(endDate) || endDate <= startDate) return { error: "Check the name and dates. The end date must be after the start date." };
  return asAdmin(async (ctx, tx) => {
    const g = await tx.group.findUnique({ where: { id: uid(f, "groupId") } });
    if (!g) return GONE;
    await tx.group.update({ where: { id: g.id }, data: { name, startDate, endDate, dueDate: dueDate(startDate), closed } });
    await audit(tx, ctx, `Changed group ${name}${startDate !== g.startDate ? `: start date from ${g.startDate} to ${startDate}` : ""}${closed !== g.closed ? (closed ? ": closed" : ": opened again") : ""}`, g.id);
    return { ok: "Saved." };
  });
}

export async function assignStaff(_: Result, f: FormData): Promise<Result> {
  return asAdmin(async (ctx, tx) => {
    const g = await tx.group.findUnique({ where: { id: uid(f, "groupId") } });
    const m = await tx.membership.findUnique({ where: { id: uid(f, "membershipId") }, include: { user: true } });
    if (!g || !m || m.providerId !== ctx.providerId || ["OWNER", "ADMIN"].includes(m.role)) return { error: "Choose a person first." };
    await tx.groupStaff.upsert({ where: { groupId_userId_role: { groupId: g.id, userId: m.userId, role: m.role } }, update: {}, create: { providerId: ctx.providerId, groupId: g.id, userId: m.userId, role: m.role } });
    await audit(tx, ctx, `Assigned ${m.user.name} to ${g.name} as ${m.role.toLowerCase()}`, g.id);
    return { ok: `${m.user.name} is assigned.` };
  });
}

export async function unassignStaff(_: Result, f: FormData): Promise<Result> {
  return asAdmin(async (ctx, tx) => {
    const s = await tx.groupStaff.findUnique({ where: { id: uid(f, "id") } });
    if (!s) return GONE;
    await tx.groupStaff.delete({ where: { id: s.id } });
    await audit(tx, ctx, `Removed a ${s.role.toLowerCase()} from a group`, s.groupId);
    return { ok: "Removed." };
  });
}

// ---- Learners ----
const learnerData = (get: (k: FieldKey) => unknown) => {
  const d = blankLearner();
  for (const { key } of FIELDS) { const v = get(key); if (typeof v === "string") d[key] = v.trim().slice(0, 100); }
  return d;
};

export async function saveLearner(_: Result, f: FormData): Promise<Result> {
  const groupId = uid(f, "groupId"), learnerId = text(f, "learnerId");
  const data: Partial<Omit<Learner, "id">> = learnerData((k) => f.get(k));
  if (!data.firstName && !data.lastName) return { error: "Add at least a first or last name." };
  // ID numbers are hidden until someone asks to see them. A hidden number is not sent, so it is not changed.
  if (learnerId) for (const k of ["nationalId", "altId"] as const) if (!f.has(k)) delete data[k];
  try {
    const r = await asAdmin(async (ctx, tx) => {
      if (learnerId) {
        const l = await tx.learner.findUnique({ where: { id: uid(f, "learnerId") } });
        if (!l) return GONE;
        await tx.learner.update({ where: { id: l.id }, data });
        const changed = FIELDS.filter(({ key }) => key in data && data[key] !== l[key]).map((x) => x.label.toLowerCase());
        if (changed.length) await audit(tx, ctx, `Changed ${l.firstName} ${l.lastName}: ${changed.join(", ")}`, l.id);
        return { ok: "Saved." };
      }
      const g = await tx.group.findUnique({ where: { id: groupId } });
      if (!g) return GONE;
      const l = await tx.learner.create({ data: { ...data, providerId: ctx.providerId } });
      await tx.enrolment.create({ data: { providerId: ctx.providerId, learnerId: l.id, groupId } });
      await audit(tx, ctx, `Added learner ${l.firstName} ${l.lastName} to ${g.name}`, l.id);
      return null;
    });
    if (r) return r;
  } catch (e) { if (duplicate(e)) return { error: "Another learner already has this ID number. To put the same person in a second group, use Import with their ID number." }; throw e; }
  redirect(`/groups/${groupId}`);
}

export async function fixField(_: Result, f: FormData): Promise<Result> {
  const field = text(f, "field") as FieldKey, value = text(f, "value", 100);
  if (!FIELDS.some((x) => x.key === field)) return GONE;
  try {
    return await asAdmin(async (ctx, tx) => {
      const l = await tx.learner.findUnique({ where: { id: uid(f, "learnerId") } });
      if (!l) return GONE;
      await tx.learner.update({ where: { id: l.id }, data: { [field]: value } });
      await audit(tx, ctx, `Changed ${l.firstName} ${l.lastName}: ${fieldOf(field).label.toLowerCase()}`, l.id);
      return { ok: "Saved." };
    });
  } catch (e) { if (duplicate(e)) return { error: "Another learner already has this ID number." }; throw e; }
}

export async function importLearners(groupId: string, rows: Record<string, unknown>[]): Promise<Result> {
  if (!UUID.test(groupId) || !Array.isArray(rows) || !rows.length) return { error: "There are no rows to import." };
  if (rows.length > 500) return { error: "Import up to 500 learners at a time." };
  const people = rows.map((r) => learnerData((k) => r?.[k])).filter((p) => p.firstName || p.lastName);
  try {
    return await asAdmin(async (ctx, tx) => {
      const g = await tx.group.findUnique({ where: { id: groupId } });
      if (!g) return GONE;
      const ids = people.map((p) => p.nationalId).filter(Boolean), alts = people.map((p) => p.altId).filter(Boolean);
      const known = await tx.learner.findMany({ where: { OR: [{ nationalId: { in: ids } }, { altId: { in: alts } }] }, select: { id: true, nationalId: true, altId: true, enrolments: { where: { groupId }, select: { id: true } } } });
      const find = (p: { nationalId: string; altId: string }) => known.find((k) => (p.nationalId && k.nationalId === p.nationalId) || (p.altId && k.altId === p.altId));
      const seen = new Set<string>(), fresh: (typeof people[number] & { id: string; providerId: string })[] = [], enrol = new Set<string>();
      let already = 0, repeated = 0;
      for (const p of people) {
        const keys = [p.nationalId && "n" + p.nationalId, p.altId && "a" + p.altId].filter(Boolean) as string[];
        if (keys.some((k) => seen.has(k))) { repeated++; continue; }
        keys.forEach((k) => seen.add(k));
        const k = find(p);
        if (k) { if (k.enrolments.length) already++; else enrol.add(k.id); } else { const id = crypto.randomUUID(); fresh.push({ ...p, id, providerId: ctx.providerId }); enrol.add(id); }
      }
      await tx.learner.createMany({ data: fresh });
      const now = Date.now(); // One millisecond apart, so the group and the QCTO file keep the order of the spreadsheet.
      await tx.enrolment.createMany({ data: [...enrol].map((learnerId, i) => ({ providerId: ctx.providerId, learnerId, groupId, createdAt: new Date(now + i) })) });
      await audit(tx, ctx, `Imported ${enrol.size} learners into ${g.name}`, groupId);
      const linked = enrol.size - fresh.length;
      return { ok: [`${enrol.size} added.`, linked && `${linked} of them were already on your system, so their saved details were kept.`, already && `${already} were already in this group.`, repeated && `${repeated} repeated ID numbers were skipped.`].filter(Boolean).join(" ") };
    });
  } catch (e) { if (duplicate(e)) return { error: "Two learners have the same ID number. Correct the spreadsheet and try again." }; throw e; }
}

export async function setWithdrawn(_: Result, f: FormData): Promise<Result> {
  return asAdmin(async (ctx, tx) => {
    const e = await tx.enrolment.findUnique({ where: { id: uid(f, "id") }, include: { learner: true, group: true } });
    if (!e) return GONE;
    await tx.enrolment.update({ where: { id: e.id }, data: { withdrawn: e.withdrawn ? "" : todayInSA() } });
    await audit(tx, ctx, `${e.withdrawn ? "Returned" : "Withdrew"} ${e.learner.firstName} ${e.learner.lastName} ${e.withdrawn ? "to" : "from"} ${e.group.name}`, e.learnerId);
    return { ok: e.withdrawn ? "Back in the group." : "Withdrawn. Their records are kept." };
  });
}

// ---- Enrolment file ----
export async function buildFile(_: Result, f: FormData): Promise<Result> {
  const today = todayInSA();
  try {
    return await asAdmin(async (ctx, tx) => {
      const g = await tx.group.findUnique({ where: { id: uid(f, "groupId") }, include: { programme: true, provider: true, submissions: { orderBy: { version: "desc" }, take: 1 }, enrolments: { where: { withdrawn: "" }, include: { learner: true }, orderBy: { createdAt: "asc" } } } });
      if (!g) return GONE;
      if (["SENT", "ACCEPTED"].includes(g.submissions[0]?.status)) return { error: "The last file was already sent. Record the QCTO’s reply first." };
      const learners = g.enrolments.map((e) => e.learner);
      const info = { sdpCode: g.provider.sdpCode, qualificationId: g.programme.qualificationId, startDate: g.startDate, endDate: g.endDate, accreditedUntil: g.programme.accreditedUntil };
      if (!learners.length) return { error: "Add learners first." };
      if (checkGroupInfo(info).length || checkGroup(learners, today).some((i) => i.blocks)) return { error: "Some checks still fail. Fix them, then build the file." };
      const rows = learners.map((l) => rowFor(l, info, today));
      const template = g.provider.templateFileId ? (await tx.storedFile.findUnique({ where: { id: g.provider.templateFileId } }))?.data : null;
      const data = await buildEnrolmentFile(rows, template);
      const name = (template ? "" : "CHECKING COPY ") + qctoFileName(today, g.provider.name);
      const fileId = await saveFile(tx, ctx.providerId, name, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", data);
      const version = (g.submissions[0]?.version ?? 0) + 1;
      await tx.submission.create({ data: { providerId: ctx.providerId, groupId: g.id, version, ruleSetVersion: RULES, usedTemplate: !!template, learnerCount: rows.length, snapshot: rows, fileId } });
      await audit(tx, ctx, `Built enrolment file version ${version} for ${g.name}`, g.id);
      return { ok: `Version ${version} is ready to download.` };
    });
  } catch (e) { if (duplicate(e)) return { error: "Someone else just built this file. Refresh the page." }; throw e; }
}

export async function recordSubmission(_: Result, f: FormData): Promise<Result> {
  const status = text(f, "status") as SubmissionStatus, on = text(f, "on"), note = text(f, "note", 1000);
  if (!inRange(on) || on > todayInSA()) return { error: "Choose a date that is not in the future." };
  return asAdmin(async (ctx, tx) => {
    const s = await tx.submission.findUnique({ where: { id: uid(f, "id") }, include: { group: { include: { submissions: { orderBy: { version: "desc" }, take: 1 } } } } });
    if (!s) return GONE;
    if (s.group.submissions[0].id !== s.id) return { error: "There is a newer version of this file. Refresh the page." };
    if (status === "SENT" && s.status === "READY") {
      if (!s.usedTemplate) return { error: "This is a checking copy. Upload the QCTO’s template in Settings, then build the file again before you send it." };
      await tx.submission.update({ where: { id: s.id }, data: { status, sentOn: on } });
    } else if ((status === "ACCEPTED" || status === "REJECTED") && s.status === "SENT") {
      if (on < s.sentOn) return { error: "The reply can’t be before the date you sent the file." };
      if (status === "REJECTED" && !note) return { error: "Write down the QCTO’s reason, so the next version fixes it." };
      await tx.submission.update({ where: { id: s.id }, data: { status, repliedOn: on, replyNote: note } });
    } else return { error: "This step was already done. Refresh the page." };
    await audit(tx, ctx, `Enrolment file version ${s.version} for ${s.group.name}: ${status.toLowerCase()} on ${on}`, s.groupId);
    return { ok: "Saved." };
  });
}

// ---- Registers and results ----
export async function correctMark(_: Result, f: FormData): Promise<Result> {
  const ctx = await getCtx(), status = text(f, "status"), reason = text(f, "reason", 300);
  if (!["PRESENT", "LATE", "ABSENT"].includes(status) || reason.length < 5) return { error: "Choose a status and give a reason." };
  const r = await ctx.run(async (tx): Promise<Result> => {
    const m = await tx.attendanceMark.findUnique({ where: { id: uid(f, "id") }, include: { session: true, enrolment: { include: { learner: true } } } });
    if (!m) return GONE;
    if (!(await groupRoles(ctx, tx, m.session.groupId)).register) return NO;
    if (m.status === status) return { error: "This is already the saved status." };
    await tx.attendanceMark.update({ where: { id: m.id }, data: { status: status as "PRESENT" } });
    await audit(tx, ctx, `Corrected the ${m.session.date} register: ${m.enrolment.learner.firstName} ${m.enrolment.learner.lastName} from ${m.status.toLowerCase()} to ${status.toLowerCase()}. Reason: ${reason}`, m.sessionId);
    return { ok: "Corrected, and the reason was logged." };
  });
  revalidatePath("/groups", "layout");
  return r;
}

export async function saveResults(_: Result, f: FormData): Promise<Result> {
  const ctx = await getCtx(), groupId = uid(f, "groupId"), assessedOn = text(f, "on");
  if (!inRange(assessedOn) || assessedOn > todayInSA()) return { error: "Choose an assessment date that is not in the future." };
  let r: Result;
  try {
    r = await ctx.run(async (tx): Promise<Result> => {
      if (!(await groupRoles(ctx, tx, groupId)).assess) return { error: "Only an assessor assigned to this group can record results." };
      const g = await tx.group.findUniqueOrThrow({ where: { id: groupId }, include: { enrolments: { where: { withdrawn: "" }, include: { results: { orderBy: { attempt: "asc" } } } } } });
      const mod = await tx.module.findFirst({ where: { id: uid(f, "moduleId"), programmeId: g.programmeId } });
      if (!mod) return GONE;
      if (assessedOn < g.startDate) return { error: "The assessment date is before training started." };
      let n = 0;
      for (const e of g.enrolments) {
        const outcome = f.get(`r-${e.id}`);
        if (outcome !== "COMPETENT" && outcome !== "NOT_YET_COMPETENT") continue;
        const last = e.results.filter((x) => x.moduleId === mod.id).at(-1);
        if (last && last.outcome === "COMPETENT" && last.upheld !== false) continue;
        await tx.moduleResult.create({ data: { providerId: ctx.providerId, enrolmentId: e.id, moduleId: mod.id, attempt: (last?.attempt ?? 0) + 1, outcome, assessedOn, assessorId: ctx.user.id } });
        n++;
      }
      if (!n) return { error: "Choose a result for at least one learner." };
      await audit(tx, ctx, `Recorded ${n} results for ${mod.code} in ${g.name}`, groupId);
      return { ok: `${n} saved. A moderator can check them now.` };
    });
  } catch (e) { if (duplicate(e)) return { error: "Someone else just saved these results. Refresh the page." }; throw e; }
  revalidatePath("/groups", "layout");
  return r;
}

export async function moderate(_: Result, f: FormData): Promise<Result> {
  const ctx = await getCtx(), upheld = f.get("decision") === "agree", note = text(f, "note", 500);
  if (!upheld && !note) return { error: "Say why you don’t agree with this result." };
  const r = await ctx.run(async (tx): Promise<Result> => {
    const x = await tx.moduleResult.findUnique({ where: { id: uid(f, "id") }, include: { enrolment: { include: { learner: true } }, module: true } });
    if (!x) return GONE;
    if (!(await groupRoles(ctx, tx, x.enrolment.groupId)).moderate) return { error: "Only a moderator assigned to this group can do this." };
    if (x.assessorId === ctx.user.id) return { error: "You recorded this result, so someone else must moderate it." };
    if (x.moderatorId) return { error: "This result was already moderated." };
    await tx.moduleResult.update({ where: { id: x.id }, data: { moderatorId: ctx.user.id, moderatedOn: todayInSA(), upheld, moderationNote: note } });
    await audit(tx, ctx, `Moderated ${x.module.code} for ${x.enrolment.learner.firstName} ${x.enrolment.learner.lastName}: ${upheld ? "agreed" : "not agreed"}`, x.id);
    return { ok: "Saved." };
  });
  revalidatePath("/groups", "layout");
  return r;
}

// ---- Logbook ----
export async function addLogbook(_: Result, f: FormData): Promise<Result> {
  const ctx = await getCtx(), date = text(f, "date"), task = text(f, "task", 1000), hours = Number(text(f, "hours").replace(",", "."));
  if (!inRange(date) || date > todayInSA()) return { error: "Choose a date that is not in the future." };
  if (!task || !(hours > 0 && hours <= 24)) return { error: "Describe the task and add the hours, up to 24." };
  const r = await ctx.run(async (tx): Promise<Result> => {
    const e = await tx.enrolment.findUnique({ where: { id: uid(f, "enrolmentId") }, include: { group: true } });
    if (!e) return { error: "Choose a learner." };
    if (!(await groupRoles(ctx, tx, e.groupId)).register) return NO;
    const mod = await tx.module.findFirst({ where: { id: uid(f, "moduleId"), programmeId: e.group.programmeId, workplace: true } });
    if (!mod) return { error: "Choose a workplace module." };
    let photoId: string | undefined;
    const photo = f.get("file");
    if (photo instanceof File && photo.size) {
      const up = await saveUpload(tx, ctx.providerId, photo, /^image\//);
      if (!up.id) return { error: up.error };
      photoId = up.id;
    }
    await tx.logbookEntry.create({ data: { providerId: ctx.providerId, enrolmentId: e.id, moduleId: mod.id, date, task, hours: Math.round(hours * 100) / 100, photoId } });
    await audit(tx, ctx, `Added a logbook entry for ${date}`, e.learnerId);
    return { ok: "Entry added." };
  });
  revalidatePath("/groups", "layout");
  return r;
}

export async function sendLogbook(_: Result, f: FormData): Promise<Result> {
  const ctx = await getCtx(), mentorName = text(f, "mentor"), email = text(f, "email"), token = newToken();
  if (!mentorName) return { error: "Add the mentor’s name." };
  const r = await ctx.run(async (tx): Promise<Result> => {
    const e = await tx.enrolment.findUnique({ where: { id: uid(f, "enrolmentId") }, include: { learner: true } });
    if (!e) return GONE;
    if (!(await groupRoles(ctx, tx, e.groupId)).register) return NO;
    // A new link replaces any older link for this learner, so only one link works at a time.
    const n = await tx.logbookEntry.updateMany({ where: { enrolmentId: e.id, status: { not: "SIGNED" } }, data: { status: "SENT_TO_MENTOR", mentorName, tokenHash: hash(token), tokenExpiresAt: new Date(Date.now() + 7 * 86400000), returnNote: "" } });
    if (!n.count) return { error: "There are no entries waiting for a signature." };
    await audit(tx, ctx, `Made a signing link for ${mentorName}, ${n.count} entries of ${e.learner.firstName} ${e.learner.lastName}`, e.learnerId);
    return { ok: `Send this link to ${mentorName}. It shows ${n.count} ${n.count === 1 ? "entry" : "entries"} and expires in 7 days.`, link: `${appUrlBase()}/sign/${token}` };
  });
  if (r?.link && email && emailOn()) await sendEmail([email], "Please sign a workplace logbook", `Hello ${mentorName}\n\n${ctx.providerName} asks you to check and sign a learner's workplace logbook.\n\n${r.link}\n\nThe link expires in 7 days.`);
  revalidatePath("/groups", "layout");
  return r;
}

export async function deleteLogbook(_: Result, f: FormData): Promise<Result> {
  const ctx = await getCtx();
  const r = await ctx.run(async (tx): Promise<Result> => {
    const l = await tx.logbookEntry.findUnique({ where: { id: uid(f, "id") }, include: { enrolment: { include: { learner: true } } } });
    if (!l) return GONE;
    if (!(await groupRoles(ctx, tx, l.enrolment.groupId)).register) return NO;
    const n = await tx.logbookEntry.deleteMany({ where: { id: l.id, status: { not: "SIGNED" } } });
    if (!n.count) return { error: "A signed entry can’t be deleted." };
    await audit(tx, ctx, `Deleted an unsigned logbook entry of ${l.enrolment.learner.firstName} ${l.enrolment.learner.lastName} for ${l.date}: ${l.task.slice(0, 200)}`, l.enrolment.learnerId);
    return { ok: "Deleted." };
  });
  revalidatePath("/groups", "layout");
  return r;
}

const SIGNATURE = /^data:image\/png;base64,[A-Za-z0-9+/=]{100,80000}$/;
export async function mentorDecision(_: Result, f: FormData): Promise<Result> {
  const tokenHash = hash(text(f, "token")), signature = String(f.get("signature") ?? ""), note = text(f, "note", 500), agree = f.get("decision") === "sign";
  if (agree && !SIGNATURE.test(signature)) return { error: "Please sign in the box first." };
  if (!agree && !note) return { error: "Please say what must change." };
  const [{ id }] = await db.$queryRaw<{ id: string | null }[]>`SELECT logbook_provider_for_token(${tokenHash}) AS id`;
  if (!id) return { error: "This link has expired or was already used." };
  return tenant(id, async (tx) => {
    const where = { tokenHash, status: "SENT_TO_MENTOR" as const, tokenExpiresAt: { gt: new Date() } };
    const first = await tx.logbookEntry.findFirst({ where });
    const n = await tx.logbookEntry.updateMany({ where, data: agree ? { status: "SIGNED", signature, signedAt: new Date(), tokenHash: null } : { status: "RETURNED", returnNote: note, tokenHash: null } });
    if (!n.count) return { error: "This link has expired or was already used." };
    await tx.auditEvent.create({ data: { providerId: id, who: `${first!.mentorName} (mentor)`, action: `${agree ? "Signed" : "Returned"} ${n.count} logbook entries`, entityId: first!.enrolmentId } });
    return { ok: agree ? "Thank you. The logbook is signed." : "Thank you. The provider will see your note." };
  });
}

// ---- Documents ----
export async function uploadEvidence(_: Result, f: FormData): Promise<Result> {
  const ctx = await getCtx(), d = docType(text(f, "type")), expiresOn = text(f, "expires");
  if (!d) return GONE;
  if (d.expires && !inRange(expiresOn)) return { error: "Add the date this document expires." };
  if (expiresOn && !inRange(expiresOn)) return { error: "Check the expiry date." };
  const r = await ctx.run(async (tx): Promise<Result> => {
    let groupId: string | null = null, learnerId: string | null = null;
    if (d.scope === "group") {
      groupId = uid(f, "groupId");
      if (!(await tx.group.findUnique({ where: { id: groupId } }))) return GONE;
      if (!(await groupRoles(ctx, tx, groupId)).register) return NO;
    } else if (!ctx.isAdmin) return NO;
    if (d.scope === "learner") {
      learnerId = uid(f, "learnerId");
      if (!(await tx.learner.findUnique({ where: { id: learnerId } }))) return GONE;
    }
    const up = await saveUpload(tx, ctx.providerId, f.get("file"));
    if (!up.id) return { error: up.error };
    await tx.evidence.create({ data: { providerId: ctx.providerId, type: d.type, groupId, learnerId, fileId: up.id, expiresOn, uploadedById: ctx.user.id } });
    await audit(tx, ctx, `Uploaded ${d.name.toLowerCase()}`, learnerId ?? groupId ?? "");
    return { ok: "Uploaded." };
  });
  revalidatePath("/", "layout");
  return r;
}

export async function removeEvidence(_: Result, f: FormData): Promise<Result> {
  return asAdmin(async (ctx, tx) => {
    const e = await tx.evidence.findUnique({ where: { id: uid(f, "id") } });
    if (!e) return GONE;
    await tx.evidence.update({ where: { id: e.id }, data: { removed: true } });
    await audit(tx, ctx, `Removed ${docType(e.type)?.name.toLowerCase()} from the monitoring file`, e.learnerId ?? e.groupId ?? "");
    return { ok: "Removed." };
  });
}

export async function toggleNotNeeded(_: Result, f: FormData): Promise<Result> {
  const type = text(f, "type");
  if (!DOCS.some((d) => d.type === type && d.optional)) return GONE;
  return asAdmin(async (ctx, tx) => {
    const p = await tx.provider.findUniqueOrThrow({ where: { id: ctx.providerId } }), off = p.notNeeded.includes(type);
    await tx.provider.update({ where: { id: ctx.providerId }, data: { notNeeded: off ? p.notNeeded.filter((t) => t !== type) : [...p.notNeeded, type] } });
    await audit(tx, ctx, `Marked ${docType(type)!.name.toLowerCase()} as ${off ? "needed" : "not needed"}`);
    return { ok: "Saved." };
  });
}

export async function acceptInvite(_: Result, f: FormData): Promise<Result> {
  const user = await requireUser();
  const [{ id }] = await db.$queryRaw<{ id: string | null }[]>`SELECT accept_invite(${hash(text(f, "token"))}, ${user.id}::uuid) AS id`;
  if (!id) return { error: "This invitation has expired or was already used. Ask for a new one." };
  await tenant(id, (tx) => tx.auditEvent.create({ data: { providerId: id, userId: user.id, who: user.name, action: "Accepted an invitation" } }));
  await setProvider(id);
  redirect("/");
}
