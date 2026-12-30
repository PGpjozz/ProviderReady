import { Docs } from "@/components/docs";
import { todayInSA } from "@/core/calendar";
import { openGroup } from "@/server/group";
export const metadata = { title: "Documents" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ctx, can, group: g } = await openGroup((await params).id);
  const items = await ctx.run((tx) => tx.evidence.findMany({ where: { groupId: g.id, removed: false }, include: { file: { select: { name: true } } }, orderBy: { createdAt: "desc" } }));
  return <section className="card"><h2>Group documents</h2><Docs scope="group" groupId={g.id} today={todayInSA()} canEdit={can.register} canRemove={ctx.isAdmin} items={items.map((e) => ({ id: e.id, type: e.type, fileId: e.fileId, name: e.file.name, expiresOn: e.expiresOn }))} /></section>;
}
