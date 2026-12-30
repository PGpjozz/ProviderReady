import { AuthForm } from "@/components/auth";
import { safeNext } from "@/core/next";
export const metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next), q = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
  return <><h1>Sign in</h1><section className="card"><AuthForm mode="in" next={next} /></section><p><a href={`/sign-up${q}`}>Create an account</a></p><p><a href="/forgot">Forgot your password?</a></p></>;
}
