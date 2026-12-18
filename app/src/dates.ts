import { getLang, tr } from "./i18n";

// Dates are plain local calendar days as "YYYY-MM-DD" strings.
// That keeps storage simple and avoids time-zone surprises.

export type Day = string;

const pad = (n: number) => String(n).padStart(2, "0");

export function toDay(d: Date): Day {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today(): Day {
  return toDay(new Date());
}

export function parseDay(day: Day): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, 12); // noon avoids DST edge cases
}

export function addDays(day: Day, n: number): Day {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
}

/** Whole days from a to b (b - a). */
export function diffDays(a: Day, b: Day): number {
  return Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86400000);
}

/** 0 = Monday … 6 = Sunday */
export function weekdayIndex(day: Day): number {
  return (parseDay(day).getDay() + 6) % 7;
}

export function mondayOf(day: Day): Day {
  return addDays(day, -weekdayIndex(day));
}

const WD_SHORT_ET = ["E", "T", "K", "N", "R", "L", "P"];
const WD_SHORT_EN = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const WD_ET = ["esmaspäev", "teisipäev", "kolmapäev", "neljapäev", "reede", "laupäev", "pühapäev"];
const WD_EN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MONTHS_ET = ["jaanuar", "veebruar", "märts", "aprill", "mai", "juuni", "juuli", "august", "september", "oktoober", "november", "detsember"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Short weekday labels in the app language, Monday first. */
export function weekdayShort(): string[] {
  return getLang() === "en" ? WD_SHORT_EN : WD_SHORT_ET;
}
/** Weekday names in the app language, Monday first. */
export function weekdayNames(): string[] {
  return getLang() === "en" ? WD_EN : WD_ET;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Teisipäev, 3. november" / "Tuesday, 3 November" */
export function longDate(day: Day): string {
  const d = parseDay(day);
  const wd = weekdayIndex(day);
  if (getLang() === "en") return `${WD_EN[wd]}, ${d.getDate()} ${MONTHS_EN[d.getMonth()]}`;
  return `${cap(WD_ET[wd])}, ${d.getDate()}. ${MONTHS_ET[d.getMonth()]}`;
}

/** "N 5.11" / "Th 5.11" */
export function shortDate(day: Day): string {
  const d = parseDay(day);
  return `${weekdayShort()[weekdayIndex(day)]} ${d.getDate()}.${d.getMonth() + 1}`;
}

/** "täna", "homme", or "N 5.11" */
export function relDate(day: Day, ref: Day): string {
  const n = diffDays(ref, day);
  if (n === 0) return tr("täna", "today");
  if (n === 1) return tr("homme", "tomorrow");
  if (n === -1) return tr("eile", "yesterday");
  return shortDate(day);
}
