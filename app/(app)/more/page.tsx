import Link from "next/link";
import { SignOut } from "@/components/auth";
import { LegalLinks } from "@/components/legal";
import { Icon } from "@/components/icons";
import { DeleteSample, OpenSample } from "@/components/sample";
import { lower } from "@/components/view";
import { switchProvider } from "@/server/actions";
import { getCtx } from "@/server/ctx";
import { isPlatform } from "@/server/platform";
export const metadata = { title: "More" };
export default async function Page() {
  const ctx = await getCtx(), others = ctx.providers.filter((p) => p.id !== ctx.providerId);
  return <><h1>More</h1>
    <section className="card phone-only"><ul className="links"><li><Link href="/calendar"><Icon name="calendar" />Calendar<Icon name="right" /></Link></li>{ctx.isAdmin && <li><Link href="/settings"><Icon name="settings" />Settings<Icon name="right" /></Link></li>}</ul></section>
    <section className="card"><h2>{ctx.user.name}</h2><p className="soft">{ctx.user.email}</p><p>At {ctx.providerName} you are {ctx.roles.map(lower).join(", ")}.</p>{!ctx.user.twoStep && <p>Protect learner records with a code from your phone each time you sign in.</p>}<div className="row" style={{ justifyContent: "flex-start" }}><Link className="btn" href="/account">{ctx.user.twoStep ? "Password and security" : "Turn on two-step sign-in"}</Link><SignOut /></div></section>
    {(await isPlatform(ctx.user.id)) && <section className="card"><h2>Your customers</h2><p>See every training provider that uses ProviderReady, with trials, payments and access.</p><div><Link className="btn main" href="/customers">Open customers</Link></div></section>}
    <section className="card"><h2>Providers</h2>{others.length > 0 && <ul className="list">{others.map((p) => <li key={p.id} className="row"><b>{p.name}</b><form action={switchProvider}><input type="hidden" name="id" value={p.id} /><button className="btn">Open</button></form></li>)}</ul>}<Link href="/setup">Add another provider</Link></section>
    <section className="card"><h2>Sample academy</h2><p>A practice provider with 14 made-up learners, registers, results and logbooks. It is separate from your real data, so change anything you like.</p>{ctx.sample ? <DeleteSample /> : <div><OpenSample /></div>}</section><LegalLinks /></>;
}
