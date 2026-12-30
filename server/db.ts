import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@prisma/client";
import { appUrl } from "./dburl.mjs";

// Only server/ may import this client. Pages and actions use ctx.run(), which picks the provider first.
const make = () => new PrismaClient({ adapter: new PrismaPg({ connectionString: appUrl(process.env.DATABASE_URL!, process.env.BETTER_AUTH_SECRET), max: 5 }) });
const g = globalThis as unknown as { db?: ReturnType<typeof make> };
export const db = (g.db ??= make());
export type Tx = Prisma.TransactionClient;

// Every tenant query runs here. The provider is set for this transaction only, so it cannot leak to another request.
export function tenant<T>(providerId: string, fn: (tx: Tx) => Promise<T>, timeout = 20000) {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.provider_id', ${providerId}, true)`;
    return fn(tx);
  }, { timeout, maxWait: 10000 });
}
