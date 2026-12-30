import { audit, getCtx, getUser, groupRoles, hash } from "@/server/ctx";
import { db, tenant, type Tx } from "@/server/db";
import { isUuid } from "@/server/group";

const missing = () => new Response("Not found", { status: 404 });
const send = (f: { name: string; mime: string; data: Uint8Array }) => new Response(Buffer.from(f.data), {
  headers: {
    "Content-Type": f.mime, "Cache-Control": "private, no-store", "Content-Security-Policy": "sandbox; default-src 'none'",
    "Content-Disposition": `${/^image\/|pdf$/.test(f.mime) ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(f.name).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16))}`,
  },
});

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, token = new URL(req.url).searchParams.get("t");
  if (!isUuid(id)) return missing();
  if (token) {
    // A mentor may see only the photos on the entries their link covers.
    const tokenHash = hash(token), [p] = await db.$queryRaw<{ id: string | null }[]>`SELECT logbook_provider_for_token(${tokenHash}) AS id`;
    if (!p.id) return missing();
    const f = await tenant(p.id, async (tx) => ((await tx.logbookEntry.count({ where: { tokenHash, photoId: id, status: "SENT_TO_MENTOR" } })) ? tx.storedFile.findUnique({ where: { id } }) : null));
    return f ? send(f) : missing();
  }
  if (!(await getUser())) return new Response("Sign in first", { status: 401 });
  const ctx = await getCtx();
  const allowed = async (tx: Tx) => {
    if (ctx.isAdmin) return true;
    const e = await tx.evidence.findFirst({ where: { fileId: id, removed: false } });
    if (e) return !e.learnerId && (!e.groupId || (await groupRoles(ctx, tx, e.groupId)).any);
    const l = await tx.logbookEntry.findFirst({ where: { photoId: id }, include: { enrolment: true } });
    return !!l && (await groupRoles(ctx, tx, l.enrolment.groupId)).any;
  };
  const f = await ctx.run(async (tx) => {
    if (!(await allowed(tx))) return null;
    const f = await tx.storedFile.findUnique({ where: { id }, include: { evidence: { select: { learnerId: true, type: true } }, submissions: { select: { groupId: true } } } });
    if (f?.submissions.length) await audit(tx, ctx, `Downloaded ${f.name}`, f.submissions[0].groupId);
    else if (f?.evidence[0]?.learnerId) await audit(tx, ctx, `Opened the document ${f.name}`, f.evidence[0].learnerId);
    return f;
  });
  return f ? send(f) : missing();
}
