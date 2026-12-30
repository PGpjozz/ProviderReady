// Only paths inside this app are allowed after signing in.
export const safeNext = (n?: string) => (typeof n === "string" && /^\/(?![/\\])[\w\-/]*$/.test(n) ? n : "/");
