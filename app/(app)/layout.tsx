import { SignOut } from "@/components/auth";
import { Nav } from "@/components/nav";
import { QueueSender } from "@/components/register";
import { switchProvider } from "@/server/actions";
import { getCtx } from "@/server/ctx";
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getCtx();
  return <>
    <header className="top"><div>
      <a className="brand" href="/">ProviderReady</a>
      <Nav admin={ctx.isAdmin} />
      <div className="row small">
        {ctx.providers.length > 1 ? <form action={switchProvider} className="row"><select name="id" aria-label="Provider" defaultValue={ctx.providerId}>{ctx.providers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><button className="linkbtn">Switch</button></form> : <span>{ctx.providerName}</span>}
        <SignOut />
      </div>
    </div></header>
    <QueueSender providerId={ctx.providerId} />
    <main>{children}</main>
  </>;
}
