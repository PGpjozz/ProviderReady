import { redirect } from "next/navigation";
import { SignOut } from "@/components/auth";
import { Agree } from "@/components/legal";
import { ActionForm } from "@/components/ui";
import { agreeToTerms } from "@/server/actions";
import { getUser } from "@/server/ctx";
export const metadata = { title: "Terms" };
export default async function Page() {
  const user = (await getUser()) ?? redirect("/sign-in");
  if (user.agreed) redirect("/");
  return <><header className="top"><div><span className="brand">ProviderReady</span><SignOut /></div></header><main><div className="narrow"><h1>Before you go on</h1><section className="card"><p>Hello {user.name}. ProviderReady now has terms and a privacy notice. Please read them once.</p><ActionForm action={agreeToTerms} button="Go on" busy="One moment"><Agree /></ActionForm></section></div></main></>;
}
