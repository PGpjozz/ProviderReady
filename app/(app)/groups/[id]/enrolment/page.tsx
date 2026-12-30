import Link from "next/link";
import { notFound } from "next/navigation";
import { FixForm } from "@/components/learner";
import { ActionForm } from "@/components/ui";
import { DayStrip, count, fullName, sentence } from "@/components/view";
import { nice, todayInSA } from "@/core/calendar";
import { checkGroup, checkGroupInfo } from "@/core/qcto";
import { buildFile, recordSubmission } from "@/server/actions";
import { openGroup } from "@/server/group";
export const metadata = { title: "Enrolment file" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { ctx, group: g } = await openGroup((await params).id), today = todayInSA();
  if (!ctx.isAdmin) notFound();
  const { provider, learners } = await ctx.run(async (tx) => ({ provider: await tx.provider.findUniqueOrThrow({ where: { id: ctx.providerId } }), learners: (await tx.enrolment.findMany({ where: { groupId: g.id, withdrawn: "" }, include: { learner: true }, orderBy: { createdAt: "asc" } })).map((e) => e.learner) }));
  const info = checkGroupInfo({ sdpCode: provider.sdpCode, qualificationId: g.programme.qualificationId, startDate: g.startDate, endDate: g.endDate, accreditedUntil: g.programme.accreditedUntil });
  const issues = checkGroup(learners, today), blocks = issues.filter((i) => i.blocks).length + info.length, warnings = issues.filter((i) => !i.blocks);
  const last = g.submissions[0], status = last?.status, waiting = status === "SENT" || status === "ACCEPTED";
  const date = <label>Date<input type="date" name="on" required defaultValue={today} max={today} /></label>;
  return <>
    <section className="card">{status !== "ACCEPTED" && <DayStrip start={g.startDate} today={today} />}
      {status === "REJECTED" && <div className="fix"><b>The QCTO rejected version {last.version} on {nice(last.repliedOn)}</b><p>{last.replyNote}</p></div>}
      {status === "ACCEPTED" ? <><h2>The QCTO accepted this file</h2><p>Version {last.version} was sent on {nice(last.sentOn)} and accepted on {nice(last.repliedOn)}. Add the reply under <Link href={`/groups/${g.id}/documents#ENROLMENT_PROOF`}>Documents</Link>.</p></>
        : status === "SENT" ? <><h2>Waiting for the QCTO</h2><p>Version {last.version} was sent on {nice(last.sentOn)}. Record the reply when it arrives.</p>
          <div className="two"><ActionForm action={recordSubmission} button="It was accepted"><input type="hidden" name="id" value={last.id} /><input type="hidden" name="status" value="ACCEPTED" />{date}</ActionForm>
            <ActionForm action={recordSubmission} button="It was rejected"><input type="hidden" name="id" value={last.id} /><input type="hidden" name="status" value="REJECTED" />{date}<label>Reason the QCTO gave<textarea name="note" required /></label></ActionForm></div></>
        : <><h2>{!learners.length ? "Add learners first" : blocks ? `Fix ${count(blocks, "problem")} to get the file` : "Every check passes"}</h2>
          <p>{blocks || !learners.length ? "The QCTO rejects the whole file when one field is wrong." : `${count(learners.length, "learner")} will go in the file.`}{warnings.length > 0 && ` There ${warnings.length === 1 ? "is" : "are"} also ${count(warnings.length, "warning")} to look at below.`}</p>
          {!provider.templateFileId && <div className="banner">Without the QCTO’s template, the app can only build a checking copy, which you can’t send. <Link href="/settings?tab=template">Upload the template</Link></div>}
          {learners.length > 0 && !blocks && <ActionForm action={buildFile} button={last ? "Build a new version" : "Build the file"} busy="Building and checking"><input type="hidden" name="groupId" value={g.id} /></ActionForm>}
          {status === "READY" && last.usedTemplate && <div className="form"><h3>Version {last.version} is ready</h3><p>Download it below and email it to <b>learnerenrolments@qcto.org.za</b> without renaming or changing it. Then record the date here.</p>
            <ActionForm action={recordSubmission} button="I sent it" className="inline"><input type="hidden" name="id" value={last.id} /><input type="hidden" name="status" value="SENT" />{date}</ActionForm></div>}</>}
    </section>
    {g.submissions.length > 0 && <section className="card"><h2>File versions</h2><ul className="list">{g.submissions.map((s) => <li key={s.id} className="row"><div><b>Version {s.version}</b><p className="small soft">{count(s.learnerCount, "learner")}, built {nice(s.createdAt.toISOString().slice(0, 10))}{s.usedTemplate ? "" : ", checking copy"}</p></div><div className="row"><span className="tag">{sentence(s.status)}</span><a className="btn" href={`/api/files/${s.fileId}`}>Download</a></div></li>)}</ul></section>}
    {!waiting && info.map((m) => <div key={m} className="fix"><p>{m}</p><Link href={/completion/.test(m) ? `/groups/${g.id}/settings` : /SDP/.test(m) ? "/settings?tab=provider" : "/settings?tab=programmes"}>Open settings</Link></div>)}
    {!waiting && learners.filter((l) => issues.some((i) => i.learnerId === l.id && (i.blocks || i.field !== "areaCode"))).map((l) => <section key={l.id} className="card"><div className="row"><h2>{fullName(l)}</h2><Link href={`/groups/${g.id}/learners/${l.id}`}>All details</Link></div>
      {issues.filter((i) => i.learnerId === l.id && (i.blocks || i.field !== "areaCode")).map((i) => <FixForm key={i.field + i.message} issue={i} value={i.field === "nationalId" || i.field === "altId" ? "" : l[i.field]} />)}</section>)}
    {!waiting && warnings.some((i) => i.field === "areaCode") && <div className="banner">{count(warnings.filter((i) => i.field === "areaCode").length, "learner")} {warnings.filter((i) => i.field === "areaCode").length === 1 ? "has" : "have"} no Stats SA area code. Add the code on the learner’s page, or in the spreadsheet you import.</div>}
  </>;
}
