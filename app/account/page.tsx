import Link from "next/link";
import { ChangePassword, TwoStep } from "@/components/account";
import { LegalLinks } from "@/components/legal";
import { ActionForm } from "@/components/ui";
import { deleteAccount } from "@/server/actions";
import { requireUser } from "@/server/ctx";
export const metadata = { title: "Password and security" };
export default async function Page() {
  const user = await requireUser();
  return <><header className="top"><div><Link className="brand" href="/">ProviderReady</Link><Link href="/more">Back</Link></div></header><main><div className="narrow">
    <div><h1>Password and security</h1><p className="soft">{user.name}, {user.email}</p></div>
    <section className="card"><h2>Two-step sign-in</h2><TwoStep on={user.twoStep} /></section>
    <section className="card"><h2>Change your password</h2><ChangePassword /></section>
    <section className="card"><h2>Delete your account</h2><p>You lose access to every provider you belong to. Records you signed for a provider stay with that provider, with your name.</p><details><summary>Delete my account</summary><ActionForm action={deleteAccount} button="Delete my account" busy="Deleting" confirm="Delete your account for good?"><label>Your password<input name="password" type="password" required autoComplete="current-password" /></label></ActionForm></details></section>
    <LegalLinks /></div></main></>;
}
