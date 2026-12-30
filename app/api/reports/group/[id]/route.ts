import { audit, getCtx, getUser, groupRoles } from "@/server/ctx";
import { progressBook } from "@/server/excel";
import { isUuid } from "@/server/group";
import { progressFacts } from "@/server/progress";
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return new Response("Not found", { status: 404 });
  if (!(await getUser())) return new Response("Sign in first", { status: 401 });
  const ctx = await getCtx();
  const f = await ctx.run(async (tx) => {
    if (!(await groupRoles(ctx, tx, id)).any) return null;
    const f = await progressFacts(ctx, tx, id);
    if (f.groups[0]) await audit(tx, ctx, `Downloaded the progress of ${f.groups[0].name}`, id);
    return f;
  });
  const g = f?.groups[0];
  if (!f || !g) return new Response("Not found", { status: 404 });
  const book = await progressBook(g.name, f.rows.map((r) => ({ name: r.name, p: r.p, marks: new Map(r.marks.map((m) => [m.sessionId, m.status.toLowerCase()])) })), g.sessions.map((s) => ({ id: s.id, date: s.date, module: s.module.code })));
  return new Response(Buffer.from(book), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Cache-Control": "private, no-store", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(`Progress ${g.name}.xlsx`).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16))}` } });
}
