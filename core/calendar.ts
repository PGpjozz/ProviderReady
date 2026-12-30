// Working days in South Africa. Dates are "YYYY-MM-DD" strings, handled in UTC.
const DAY = 86400000;
const parse = (d: string) => new Date(d + "T00:00:00Z");
const iso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(new Date(parse(d).getTime() + n * DAY));

export function todayInSA(now = new Date()) {
  return iso(new Date(now.getTime() + 2 * 3600000));
}

function easterSunday(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return iso(new Date(Date.UTC(y, month - 1, day)));
}

const FIXED: [string, string][] = [
  ["01-01", "New Year's Day"], ["03-21", "Human Rights Day"], ["04-27", "Freedom Day"],
  ["05-01", "Workers' Day"], ["06-16", "Youth Day"], ["08-09", "National Women's Day"],
  ["09-24", "Heritage Day"], ["12-16", "Day of Reconciliation"], ["12-25", "Christmas Day"],
  ["12-26", "Day of Goodwill"],
];

// Does not know about one-off holidays, such as election days.
export function holidays(year: number): Record<string, string> {
  const out: Record<string, string> = {};
  const easter = easterSunday(year);
  out[addDays(easter, -2)] = "Good Friday";
  out[addDays(easter, 1)] = "Family Day";
  for (const [md, name] of FIXED) out[`${year}-${md}`] = name;
  for (const [md, name] of FIXED) {
    const d = `${year}-${md}`;
    const monday = addDays(d, 1);
    if (parse(d).getUTCDay() === 0 && !out[monday]) out[monday] = `${name} (observed)`;
  }
  return out;
}

export function isWorkingDay(d: string) {
  const w = parse(d).getUTCDay();
  return w !== 0 && w !== 6 && !holidays(+d.slice(0, 4))[d];
}

// The start date counts as day 1 when it is a working day. This gives the earlier, safer date.
export function workingDaysFrom(start: string, count: number) {
  const days: string[] = [];
  for (let d = start; days.length < count; d = addDays(d, 1)) if (isWorkingDay(d)) days.push(d);
  return days;
}
export const dueDate = (start: string, count = 21) => workingDaysFrom(start, count)[count - 1];

// Working days left including today. Negative when the date has passed.
export function workingDaysLeft(today: string, due: string) {
  let n = 0;
  if (today <= due) {
    for (let d = today; d <= due; d = addDays(d, 1)) if (isWorkingDay(d)) n++;
    return n;
  }
  for (let d = addDays(due, 1); d <= today; d = addDays(d, 1)) if (isWorkingDay(d)) n--;
  return n;
}

export const nice = (d: string) =>
  parse(d).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
