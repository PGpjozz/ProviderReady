import Link from "next/link";
import { AuthForm } from "@/components/auth";
import { safeNext } from "@/core/next";
export const metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next), q = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
  return <><h1>Sign in</h1><section className="card"><AuthForm mode="in" next={next} /></section><p><Link href={`/sign-up${q}`}>Create an account</Link></p><p><Link href="/forgot">Forgot your password?</Link></p></>;
}
