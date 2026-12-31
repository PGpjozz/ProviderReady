import Link from "next/link";
import { ActionForm } from "@/components/ui";
import { OpenSample } from "@/components/sample";
import { SignOut } from "@/components/auth";
import { createProvider } from "@/server/actions";
import { requireUser } from "@/server/ctx";
export const metadata = { title: "Add your provider" };
export default async function Page() {
  const user = await requireUser();
  return <><header className="top"><div><span className="brand">ProviderReady</span><SignOut /></div></header><main><div className="narrow">
    <div><h1>Add your training provider</h1><p className="soft">Hello {user.name}. If you were invited by a provider, open your invitation link instead.</p></div>
    <section className="card"><ActionForm action={createProvider} button="Add provider">
      <label>Provider name, exactly as on the accreditation letter<input name="name" required maxLength={200} /></label>
      <label>Accreditation number<input name="number" required maxLength={100} /></label>
      <label>SDP code, if you have it<input name="sdp" maxLength={50} /></label>
      <label>Main campus name<input name="campus" required defaultValue="Main campus" /></label>
    </ActionForm></section><section className="card"><h2>Only looking around?</h2><p>Open a practice academy with made-up learners, registers and results. You can add your own provider later.</p><div><OpenSample /></div></section><p className="small"><Link href="/account">Password and security</Link></p></div></main></>;
}
