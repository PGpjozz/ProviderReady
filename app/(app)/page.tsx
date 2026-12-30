import Link from "next/link";
import { Icon } from "@/components/icons";
import { Weeks } from "@/components/progress";
import { OpenSample } from "@/components/sample";
import { DayStrip, DueTag, count } from "@/components/view";
import { addDays, nice } from "@/core/calendar";
import { getCtx } from "@/server/ctx";
import { dateItems } from "@/server/dates";
import { readiness } from "@/server/facts";
import { progressFacts } from "@/server/progress";

export default async function Home() {
  const ctx = await getCtx();
  const { ready, prog, dates, setup } = await ctx.run(async (tx) => ({
    ready: await readiness(ctx, tx), prog: await progressFacts(ctx, tx), dates: await dateItems(ctx, tx),
    setup: ctx.isAdmin && !ctx.sample ? { programmes: await tx.programme.count(), modules: await tx.module.count(), groups: await tx.group.count(), learners: await tx.learner.count(), staff: await tx.membership.count(), registers: await tx.registerSession.count() } : null,
  }));
  const { today, checks, groups, provider } = ready, first = groups[0];
  const steps = setup && [
    { name: "Add a qualification", done: setup.programmes > 0, note: "With its SAQA qualification ID", link: "/settings?tab=programmes" },
    { name: "Add its modules", done: setup.modules > 0, note: "Paste the whole list from the curriculum at once", link: "/settings?tab=programmes" },
    { name: "Add a group", done: setup.groups > 0, note: "The QCTO due date is worked out for you", link: "/groups" },
    { name: "Add learners", done: setup.learners > 0, note: "Import your own Excel file, or type them in", link: first ? `/groups/${first.id}/import` : "/groups" },
    { name: "Upload the QCTO’s learner template", done: !!provider.templateFileId, note: "The app fills in your own copy", link: "/settings?tab=template" },
    { name: "Invite your staff", done: setup.staff > 1, note: "Results need an assessor and a different moderator", link: "/settings?tab=staff" },
    { name: "Take the first register", done: setup.registers > 0, note: "Learners sign on the phone", link: first ? `/groups/${first.id}/registers/new` : "/groups" },
  ];
  const left = steps?.filter((s) => !s.done) ?? [], step = left[0];
  const guide = steps && step && <section className="card guide"><div className="row"><h2>Set up {ctx.providerName}</h2><span className="tag">{steps.length - left.length} of {steps.length} done</span></div>
    <div className="bar" role="img" aria-label={`${steps.length - left.length} of ${steps.length} steps done`}><i style={{ width: `${((steps.length - left.length) / steps.length) * 100}%` }} /></div>
    <div className="next"><div><p className="small">Next step</p><h3>{step.name}</h3><p className="small">{step.note}</p></div><Link className="btn sun" href={step.link}>{step.name}</Link></div>
    <details open={!setup.groups}><summary>All steps</summary><ul className="steps">{steps.map((s) => <li key={s.name} className={s.done ? "done" : ""}><Icon name={s.done ? "check" : "right"} size={18} /><Link href={s.link}>{s.name}</Link>{s.done && <span className="small soft">Done</span>}</li>)}</ul></details></section>;
  const sample = steps && !setup.registers && <section className="card"><h2>See it with data first</h2><p>Open a practice academy with 14 made-up learners, signed registers, results and mistakes to fix. Your real provider stays as it is.</p><div><OpenSample /></div></section>;
  if (!groups.length) return ctx.isAdmin ? <><h1>Get your first enrolment file ready</h1>{guide}{sample}{!guide && <section className="card"><p>No open groups.</p><div><Link className="btn main" href="/groups">Add a group</Link></div></section>}</> : <section className="card"><h1>No groups yet</h1><p>The owner or administrator must assign you to a group first.</p></section>;

  const waiting = groups.filter((g) => !["SENT", "ACCEPTED"].includes(g.submission)), due = ctx.isAdmin ? waiting[0] : undefined;
  const risky = prog.rows.filter((r) => r.p.risks.length), all = [...checks, ...groups.flatMap((g) => g.checks)], inPlace = all.filter((c) => c.done).length;
  const marks = prog.rows.flatMap((r) => r.marks).filter((m) => m.date > addDays(today, -30)), attended = marks.filter((m) => m.status !== "ABSENT").length;
  const done = prog.rows.reduce((n, r) => n + r.p.competent, 0), of = prog.rows.reduce((n, r) => n + r.p.modules, 0), soon = dates.filter((d) => d.date >= today).slice(0, 4);
  const teaches = ctx.isAdmin || ctx.roles.includes("FACILITATOR"), registers = teaches ? groups.filter((g) => g.started && g.learners.length && !g.registerToday) : [];
  const moderate = ctx.isAdmin || ctx.roles.includes("MODERATOR") ? groups.filter((g) => g.resultsMissingModeration) : [], unsigned = teaches ? groups.filter((g) => g.unsignedLogbook) : [];
  const tasks = [
    ...registers.map((g) => ({ k: "r" + g.id, name: "Take today’s register", note: g.name, link: `/groups/${g.id}/registers/new` })),
    ...moderate.map((g) => ({ k: "m" + g.id, name: `${count(g.resultsMissingModeration, "result")} waiting for moderation`, note: g.name, link: `/groups/${g.id}/results` })),
    ...unsigned.map((g) => ({ k: "l" + g.id, name: `${count(g.unsignedLogbook, "logbook entry", "logbook entries")} without a mentor’s signature`, note: g.name, link: `/groups/${g.id}/logbook` })),
  ];
  return <>
    <div><p className="soft small">{new Date(today + "T00:00:00Z").toLocaleDateString("en-ZA", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</p><h1>{due ? (today > due.dueDate ? `${due.name} is late` : `${due.name} is due next`) : ctx.isAdmin ? "All enrolment files are sent" : "Your groups"}</h1></div>
    {guide}
    {due && <section className="card"><div className="row"><div><h2>QCTO enrolment file</h2><p className="small soft">{due.programme}</p></div><DueTag status={due.submission} dueDate={due.dueDate} today={today} /></div><DayStrip start={due.startDate} today={today} />
      <div className="row"><p>{due.submission === "REJECTED" ? "The QCTO rejected the last file." : due.submission === "READY" ? "The file is built. Send it, then record the date." : !due.learners.length ? "Add learners to this group first." : `${count(due.learners.length, "learner")} in this group.`}</p><Link className={guide ? "btn" : "btn main"} href={due.learners.length ? `/groups/${due.id}/enrolment` : `/groups/${due.id}/import`}>{due.learners.length ? "Open the enrolment file" : "Import learners"}</Link></div></section>}
    {sample}
    <section className="stats" aria-label="Numbers">
      <Link href={ctx.isAdmin ? "/learners" : "/groups"}><b>{prog.rows.length}</b><span>{prog.rows.length === 1 ? "learner" : "learners"} in open groups</span></Link>
      <div><b>{marks.length ? `${Math.round((attended / marks.length) * 100)}%` : "–"}</b><span>attendance in 30 days</span></div>
      <div><b>{done}<small> of {of}</small></b><span>modules competent</span></div>
      <Link href="/evidence"><b>{inPlace}<small> of {all.length}</small></b><span>monitoring items in place</span></Link></section>
    <div className="two"><div className="stack">
      <section className="card"><h2>Weekly attendance</h2><Weeks weeks={prog.weeks} target={prog.target} /></section>
      <section className="card"><h2>{risky.length ? "Learners who need attention" : "No learner needs attention"}</h2>{risky.length ? <ul className="list">{risky.slice(0, 5).map((r) => <li key={r.enrolmentId} className="row"><div><Link href={`/groups/${r.group.id}/progress`}><b>{r.name}</b></Link><p className="small soft">{r.group.name}</p></div><span className="small bad">{r.p.risks[0]}</span></li>)}</ul> : <p>Low attendance, missed registers and failed modules show here.</p>}{risky.length > 5 && <p className="small">And {risky.length - 5} more, under each group’s Progress tab.</p>}</section>
    </div><div className="stack">
      <section className="card"><h2>To do</h2>{tasks.length ? <ul className="links">{tasks.slice(0, 6).map((t) => <li key={t.k}><Link href={t.link}><span><b>{t.name}</b><span className="small soft">{t.note}</span></span><Icon name="right" /></Link></li>)}</ul> : <p>Nothing is waiting for you.</p>}</section>
      <section className="card"><div className="row"><h2>Coming up</h2><Link className="small" href="/calendar">Calendar</Link></div>{soon.length ? <ul className="list">{soon.map((d, i) => <li key={i}><Link href={d.link}><b>{d.title}</b></Link><p className="small soft">{nice(d.date)}, {d.note}</p></li>)}</ul> : <p>No dates ahead.</p>}</section>
      <section className="card"><h2>Groups</h2><ul className="list">{groups.map((g) => <li key={g.id} className="row"><Link href={`/groups/${g.id}`}><b>{g.name}</b></Link><DueTag status={g.submission} dueDate={g.dueDate} today={today} /></li>)}</ul></section>
    </div></div></>;
}
