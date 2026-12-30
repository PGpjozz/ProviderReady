"use client";
import { useState } from "react";
import { addDays, dueDate, nice } from "@/core/calendar";
import { realDate } from "@/core/qcto";
export function StartDate({ today, start: s0, end }: { today: string; start?: string; end?: string }) {
  const [start, setStart] = useState(s0 ?? today), good = realDate(start) && start >= "2020-01-01" && start < "2100";
  return <><label>Training starts<input type="date" name="start" required value={start} onChange={(e) => setStart(e.target.value)} /></label>
    {good && <p className="small">The QCTO file is due by <b>{nice(dueDate(start))}</b>. That is 21 working days, without weekends and public holidays.</p>}
    <label>Expected completion date<input type="date" name="end" required defaultValue={end ?? addDays(today, 365)} /></label></>;
}
