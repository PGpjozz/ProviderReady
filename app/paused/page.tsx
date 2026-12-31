import { redirect } from "next/navigation";
import { SignOut } from "@/components/auth";
import { DeleteProvider } from "@/components/provider";
import { Contact } from "@/components/paper";
import { switchProvider } from "@/server/actions";
import { loadCtx } from "@/server/ctx";
export const metadata = { title: "Access is paused" };
export default async function Page() {
  const ctx = await loadCtx(), others = ctx.providers.filter((p) => p.id !== ctx.providerId);
  if (!ctx.paused) redirect("/");
  return <><header className="top"><div><span className="brand">ProviderReady</span><SignOut /></div></header><main><div className="narrow">
    <section className="card"><h1>Access for {ctx.providerName} is paused</h1><p>Your records are safe and nothing was deleted. {ctx.isOwner ? <>To turn access on again, contact <Contact />.</> : "Ask the owner of your provider to sort this out."}</p>{ctx.isOwner && <div><a className="btn main" href="/api/export">Download all data (ZIP)</a></div>}</section>
    {others.length > 0 && <section className="card"><h2>Your other providers</h2><ul className="list">{others.map((p) => <li key={p.id} className="row"><b>{p.name}</b><form action={switchProvider}><input type="hidden" name="id" value={p.id} /><button className="btn">Open</button></form></li>)}</ul></section>}
    {ctx.isOwner && <DeleteProvider name={ctx.providerName} />}</div></main></>;
}
