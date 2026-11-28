/** Month keys look like "Jan-25". Custom labels are allowed (PRD Q7). */

export const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
] as const;

const MONTH_KEY_RE = /^([A-Za-z]{3})-(\d{2})$/;

function parseMonthKey(key: string): { monthIndex: number; yy: number } | null {
  const match = MONTH_KEY_RE.exec(key);
  if (!match) return null;
  const monthIndex = MONTH_NAMES.findIndex((m) => m.toLowerCase() === match[1].toLowerCase());
  if (monthIndex < 0) return null;
  return { monthIndex, yy: Number(match[2]) };
}

export function isMonthKey(key: string): boolean {
  return parseMonthKey(key) !== null;
}

/** "Jan-25" → "Feb-25", "Dec-25" → "Jan-26". Custom labels become "{label} (next)". */
export function nextOf(key: string): string {
  const parsed = parseMonthKey(key);
  if (!parsed) return `${key} (next)`;
  if (parsed.monthIndex === 11) {
    return `Jan-${String((parsed.yy + 1) % 100).padStart(2, "0")}`;
  }
  return `${MONTH_NAMES[parsed.monthIndex + 1]}-${String(parsed.yy).padStart(2, "0")}`;
}

/** yyyymm sort index ("Jan-25" → 202501). Custom labels sort last. */
export function monthSortIndex(key: string): number {
  const parsed = parseMonthKey(key);
  if (!parsed) return Number.MAX_SAFE_INTEGER;
  return (2000 + parsed.yy) * 100 + parsed.monthIndex + 1;
}

/** Month keys in chronological order (stable for custom labels). */
export function sortMonthKeys(keys: readonly string[]): string[] {
  return keys
    .map((key, i) => ({ key, i, idx: monthSortIndex(key) }))
    .sort((a, b) => a.idx - b.idx || a.i - b.i)
    .map((x) => x.key);
}

/** The month key for a date, e.g. 2026-11-24 → "Nov-26". */
export function monthKeyOf(date: Date): string {
  return `${MONTH_NAMES[date.getMonth()]}-${String(date.getFullYear() % 100).padStart(2, "0")}`;
}

/** "Jan-25" → { month: "Jan", year: "25" }. Custom labels return null. */
export function splitMonthKey(key: string): { month: string; year: string } | null {
  const parsed = parseMonthKey(key);
  return parsed ? { month: MONTH_NAMES[parsed.monthIndex], year: String(parsed.yy).padStart(2, "0") } : null;
}

/**
 * The key to open after the month or year select changes. Keeps the other half when that
 * month exists, otherwise the nearest existing month in the chosen year.
 */
export function pickMonthKey(
  keys: readonly string[],
  current: string,
  change: { month?: string; year?: string },
): string | null {
  const cur = splitMonthKey(current);
  if (!cur) return null;
  const wanted = `${change.month ?? cur.month}-${change.year ?? cur.year}`;
  const exact = keys.find((k) => k.toLowerCase() === wanted.toLowerCase());
  if (exact) return exact;
  const year = change.year ?? cur.year;
  const inYear = keys.filter((k) => splitMonthKey(k)?.year === year);
  if (inYear.length === 0) return null;
  const target = monthSortIndex(wanted);
  return inYear.reduce((a, b) => (Math.abs(monthSortIndex(b) - target) < Math.abs(monthSortIndex(a) - target) ? b : a));
}

/** URL segment ↔ key. Keys may contain spaces/& for custom labels, so always encode. */
export function monthHref(key: string, tab: MonthTab = "dashboard"): string {
  const base = `/m/${encodeURIComponent(key)}`;
  return tab === "dashboard" ? base : `${base}/${tab}`;
}

/** The `[month]` URL segment → month key. Tolerates already-decoded and malformed values. */
export function decodeMonthParam(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export type MonthTab ="dashboard" | "expenses" | "income" | "budget" | "ai";

export const MONTH_TABS: readonly MonthTab[] = ["dashboard", "expenses", "income", "budget", "ai"];

/** The tab for a pathname like "/m/Jan-25/expenses" (dashboard when none). */
export function tabFromPathname(pathname: string): MonthTab {
  const last = pathname.split("/").filter(Boolean)[2];
  return MONTH_TABS.find((t) => t === last) ?? "dashboard";
}
