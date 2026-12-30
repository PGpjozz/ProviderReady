import { notFound } from "next/navigation";
import { ImportForm } from "@/components/import";
import { todayInSA } from "@/core/calendar";
import { openGroup } from "@/server/group";
export const metadata = { title: "Import learners" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ctx, group } = await openGroup((await params).id);
  if (!ctx.isAdmin) notFound();
  return <ImportForm groupId={group.id} today={todayInSA()} />;
}
