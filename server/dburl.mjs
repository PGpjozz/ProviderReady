import { createHmac } from "node:crypto";
// The app role's password is worked out from the app secret, so there is no extra secret to store.
export function appPassword(secret) {
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set");
  return "Pr9_" + createHmac("sha256", secret).update("providerready_app database role").digest("base64url");
}
export function appUrl(ownerUrl, secret) {
  const u = new URL(ownerUrl);
  u.username = "providerready_app";
  u.password = appPassword(secret);
  // Says out loud what "require" already means in this driver: check the certificate fully.
  if (u.searchParams.get("sslmode") === "require") u.searchParams.set("sslmode", "verify-full");
  return u.toString();
}
