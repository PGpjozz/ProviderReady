import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getCtx, groupRoles } from "./ctx";

export const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s) && /^\w{8}-\w{4}-\w{4}-\w{4}-\w{12}$/.test(s);

// Every group page opens its group here, so nobody can open a group they are not assigned to.
export const openGroup = cache(async (id: string) => {
  const ctx = await getCtx();
  if (!isUuid(id)) notFound();
  return ctx.run(async (tx) => {
    const can = await groupRoles(ctx, tx, id);
    const group = can.any ? await tx.group.findUnique({ where: { id }, include: { programme: { include: { modules: { orderBy: { code: "asc" } } } }, campus: true, submissions: { orderBy: { version: "desc" }, omit: { snapshot: true } } } }) : null;
    if (!group) notFound();
    return { ctx, can, group };
  });
});
