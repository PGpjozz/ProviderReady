import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { requireUser } from "./ctx";
import { db, type Tx } from "./db";

// The people who run ProviderReady. They are named in the database, never through the app.
export const isPlatform = cache(async (userId: string) => !!(await db.platformAdmin.findUnique({ where: { userId } })));
export async function platformCtx() {
  const user = await requireUser();
  if (!(await isPlatform(user.id))) notFound();
  // The database checks this person again for every customer and payment row.
  const run = <T>(fn: (tx: Tx) => Promise<T>) => db.$transaction(async (tx) => { await tx.$executeRaw`SELECT set_config('app.admin_user', ${user.id}, true)`; return fn(tx); });
  return { user, run };
}
export type Usage = { provider: string; name: string; owners: { name: string; email: string }[]; learners: number; groups: number; staff: number; files: number; last_used: Date | null };
export const usage = (tx: Tx, userId: string) => tx.$queryRaw<Usage[]>`SELECT * FROM customer_usage(${userId}::uuid)`;
