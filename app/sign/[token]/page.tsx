import { MentorForm } from "@/components/ui";
import { nice } from "@/core/calendar";
import { mentorDecision } from "@/server/actions";
import { hash } from "@/server/ctx";
import { db, tenant } from "@/server/db";
export const metadata = { title: "Sign a logbook" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params, tokenHash = hash(token);
  const [{ id }] = await db.$queryRaw<{ id: string | null }[]>`SELECT logbook_provider_for_token(${tokenHash}) AS id`;
  const data = id && await tenant(id, async (tx) => ({
    provider: await tx.provider.findUniqueOrThrow({ where: { id }, select: { name: true } }),
    entries: await tx.logbookEntry.findMany({ where: { tokenHash, status: "SENT_TO_MENTOR" }, orderBy: { date: "asc" }, include: { module: { select: { title: true } }, enrolment: { select: { learner: { select: { firstName: true, lastName: true } } } } } }),
  }));
  return <><header className="top"><div><span className="brand">ProviderReady</span></div></header><main><div className="narrow">
    {!data || !data.entries.length ? <section className="card"><h1>Nothing to sign here</h1><p>These entries were already handled, or the link has expired. Ask the training provider for a new link if you still need to sign.</p></section> : <>
      <div><p className="soft">{data.provider.name}</p><h1>{data.entries[0].enrolment.learner.firstName} {data.entries[0].enrolment.learner.lastName}’s logbook</h1><p>{data.entries[0].mentorName}, please check these entries.</p></div>
      <section className="card"><ul className="list">{data.entries.map((e) => <li key={e.id}><b>{nice(e.date)}, {String(e.hours)} hours</b><p>{e.task}</p><p className="small soft">{e.module.title}</p>{e.photoId && <a href={`/api/files/${e.photoId}?t=${token}`} target="_blank">See the photo</a>}</li>)}</ul></section>
      <section className="card"><MentorForm action={mentorDecision} token={token} /></section></>}
  </div></main></>;
}
