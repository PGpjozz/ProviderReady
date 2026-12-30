import Link from "next/link";
import { AuthForm } from "@/components/auth";
import { emailOn } from "@/server/email";
export const metadata = { title: "Forgot password" };
export const dynamic = "force-dynamic";
export default function Page() {
  return <><h1>Reset your password</h1><section className="card">{emailOn() ? <AuthForm mode="forgot" /> : <p>Reset emails are not switched on yet. Ask the person who runs ProviderReady to help you.</p>}</section><p><Link href="/sign-in">Back to sign in</Link></p></>;
}
