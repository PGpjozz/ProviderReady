import Link from "next/link";
import { SignOut } from "@/components/auth";
import { Nav } from "@/components/nav";
import { QueueSender } from "@/components/register";
import { switchProvider } from "@/server/actions";
import { getCtx } from "@/server/ctx";
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getCtx(), own = ctx.providers.find((p) => p.id !== ctx.providerId);
  return <div className="shell">
    <a className="skip" href="#main">Skip to the page</a>
    <header className="side"><Link className="brand" href="/"><img src="/icon.svg" width="28" height="28" alt="" />ProviderReady</Link>
      <Link className="who small" href="/more">{ctx.providerName}</Link>
      <Nav admin={ctx.isAdmin} />
      <div className="foot small wide-only"><b>{ctx.user.name}</b><Link href="/more">Switch provider</Link><SignOut /></div>
    </header>
    <div className="page">
      {ctx.sample && <div className="notice row"><span>Sample academy. Everyone here is made up.</span>{own ? <form action={switchProvider}><input type="hidden" name="id" value={own.id} /><button className="linkbtn">Go to {own.name}</button></form> : <Link href="/setup">Add my own provider</Link>}</div>}
      <QueueSender providerId={ctx.providerId} />
      <main id="main">{children}</main>
    </div>
  </div>;
}
