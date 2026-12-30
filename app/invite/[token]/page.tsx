import Link from "next/link";
import { ActionForm } from "@/components/ui";
import { acceptInvite } from "@/server/actions";
import { getUser, hash } from "@/server/ctx";
import { db } from "@/server/db";
export const metadata = { title: "Invitation" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, user = await getUser();
  const [i] = await db.$queryRaw<{ provider_name: string; invited_name: string; invited_role: string }[]>`SELECT * FROM invite_info(${hash(token)})`;
  const next = encodeURIComponent(`/invite/${token}`);
  return <><header className="top"><div><span className="brand">ProviderReady</span></div></header><main><div className="narrow">
    {!i ? <section className="card"><h1>This invitation no longer works</h1><p>It has expired or was already used. Ask for a new one.</p><Link href="/">Go to ProviderReady</Link></section>
      : <section className="card"><h1>Join {i.provider_name}</h1><p>{i.invited_name}, you are invited as {i.invited_role.toLowerCase()}.</p>
        {user ? <><p>You are signed in as <b>{user.email}</b>.</p><ActionForm action={acceptInvite} button="Accept invitation" busy="Joining"><input type="hidden" name="token" value={token} /></ActionForm></>
          : <><Link className="btn main" href={`/sign-up?next=${next}`}>Create an account</Link><Link className="btn" href={`/sign-in?next=${next}`}>I already have an account</Link></>}
      </section>}
  </div></main></>;
}
