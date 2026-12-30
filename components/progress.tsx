import { nice } from "@/core/calendar";
import type { ProgressFacts } from "@/server/progress";
import { AttendanceChart } from "./chart";
import { Icon } from "./icons";
const short = (d: string) => nice(d).split(" ").slice(0, 2).join(" ");
export const Weeks = ({ weeks, target }: { weeks: ProgressFacts["weeks"]; target: number }) => weeks.some((w) => w.rate !== null) ? <AttendanceChart weeks={weeks.map((w) => ({ ...w, label: short(w.start) }))} target={target} /> : <p>Take the first register to see attendance here.</p>;
export function ProgressRow({ r, plain }: { r: ProgressFacts["rows"][number]; plain?: boolean }) {
  const p = r.p;
  return <li className="prog">{!plain && <div className="row"><b>{r.name}</b><a className="small" href={`/api/reports/learner/${r.enrolmentId}`}>Progress report (PDF)</a></div>}
    {p.risks.length > 0 && <ul className="risks small">{p.risks.map((x) => <li key={x}><Icon name="alert" size={18} />{x}</li>)}</ul>}
    <dl><div><dt>Attendance</dt><dd>{p.attendance === null ? "None yet" : `${p.attendance}%`}</dd></div><div><dt>Modules</dt><dd>{p.competent} of {p.modules}</dd></div><div><dt>Signed hours</dt><dd>{p.hours}</dd></div></dl></li>;
}
