import { Checks, DayStrip, DueTag, count } from "@/components/view";
import { getCtx } from "@/server/ctx";
import { readiness } from "@/server/facts";
export default async function Home() {
  const ctx = await getCtx(), { today, checks, groups } = await ctx.run((tx) => readiness(ctx, tx));
  const setup = ctx.isAdmin && !groups.length ? await ctx.run(async (tx) => ({ programmes: await tx.programme.count(), modules: await tx.module.count() })) : null;
  if (setup) return <><h1>Get your first enrolment file ready</h1><section className="card"><Checks items={[
    { name: "Add a qualification", done: setup.programmes > 0, note: "With its SAQA qualification ID", link: "/settings#programmes" },
    { name: "Add its modules", done: setup.modules > 0, note: "You need these for registers and results", link: "/settings#programmes" },
    { name: "Upload the QCTO’s learner template", done: !!(await ctx.run((tx) => tx.provider.findUniqueOrThrow({ where: { id: ctx.providerId } }))).templateFileId, note: "The app fills in your own copy", link: "/settings#template" },
    { name: "Add a group", done: false, note: "The due date is worked out for you", link: "/groups" }]} /></section></>;
  if (!groups.length) return <section className="card"><h1>No groups yet</h1><p>The owner or administrator must assign you to a group first.</p></section>;
  const due = groups.filter((g) => !["SENT", "ACCEPTED"].includes(g.submission)), first = ctx.isAdmin ? due[0] : undefined;
  const registers = groups.filter((g) => g.started && !g.registerToday), gaps = [...checks, ...groups.flatMap((g) => g.checks)].filter((c) => !c.done).length;
  return <>
    <h1>{first ? `${first.name} is due next` : ctx.isAdmin ? "All enrolment files are sent" : "Your groups"}</h1>
    {first && <section className="card"><div className="row"><h2>{first.programme}</h2><DueTag status={first.submission} dueDate={first.dueDate} today={today} /></div><DayStrip start={first.startDate} today={today} />
      <div className="row"><p>{first.submission === "REJECTED" ? "The QCTO rejected the last file." : first.submission === "READY" ? "The file is built. Send it, then record the date." : `${count(first.learners.length, "learner")} in this group.`}</p><a className="btn main" href={`/groups/${first.id}/enrolment`}>Open the enrolment file</a></div></section>}
    <div className="two">
      <section className="card"><h2>{first ? "Other groups" : "Groups"}</h2><ul className="list">{groups.filter((g) => g !== first).map((g) => <li key={g.id} className="row"><a href={`/groups/${g.id}`}>{g.name}</a><DueTag status={g.submission} dueDate={g.dueDate} today={today} /></li>)}{groups.length === 1 && first && <li>No other open groups.</li>}</ul></section>
      <section className="card"><h2>Also needs attention</h2><ul className="list">
        {registers.map((g) => <li key={g.id}><a href={`/groups/${g.id}/registers/new`}>Take today’s register</a><p className="small soft">{g.name}</p></li>)}
        {gaps > 0 && <li><a href="/evidence">{count(gaps, "gap")} in the monitoring file</a></li>}
        {!registers.length && !gaps && <li>Nothing else today.</li>}
      </ul></section>
    </div></>;
}
