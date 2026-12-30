import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import { emailOn, sendEmail } from "./email";

const hosts = [process.env.APP_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`, process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`].filter(Boolean) as string[];
export const appUrlBase = () => hosts[0] || "http://localhost:3000";

export const auth = betterAuth({
  appName: "ProviderReady",
  baseURL: appUrlBase(),
  trustedOrigins: hosts,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  advanced: { database: { generateId: () => crypto.randomUUID() } },
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  rateLimit: { enabled: true, storage: "database", customRules: { "/sign-in/email": { window: 60, max: 8 }, "/sign-up/email": { window: 3600, max: 30 }, "/request-password-reset": { window: 3600, max: 5 } } },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    revokeSessionsOnPasswordReset: true,
    ...(emailOn() ? {
      sendResetPassword: async ({ user, url }: { user: { email: string }; url: string }) => {
        await sendEmail([user.email], "Reset your ProviderReady password", `Use this link to choose a new password. It works for one hour.\n\n${url}\n\nIf you did not ask for this, ignore this email.`);
      },
    } : {}),
  },
  plugins: [nextCookies()],
});
