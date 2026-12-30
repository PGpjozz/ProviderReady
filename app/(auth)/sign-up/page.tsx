import Link from "next/link";
import { AuthForm } from "@/components/auth";
import { safeNext } from "@/core/next";
export const metadata = { title: "Create an account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next), q = next === "/" ? "" : `?next=${encodeURIComponent(next)}`;
  return <><div><h1>Get your QCTO enrolments accepted</h1><p className="soft">Create an account, then add your training provider.</p></div><section className="card"><AuthForm mode="up" next={next} /></section><p>Already have an account? <Link href={`/sign-in${q}`}>Sign in</Link></p></>;
}
