// Every business day is counted in India time, as in the partner app.
export const TZ = 'Asia/Kolkata';
const OFFSET_MS = 330 * 60 * 1000;

/** YYYY-MM-DD of `d` in India time. */
export const istDay = (d = new Date()) => new Date(new Date(d).getTime() + OFFSET_MS).toISOString().slice(0, 10);

/** The UTC instant at which the India day `ymd` starts. */
export const istStart = ymd => new Date(Date.parse(`${ymd}T00:00:00.000Z`) - OFFSET_MS);

export const addDays = (ymd, n) => new Date(Date.parse(`${ymd}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = v => DATE_ONLY.test(String(v)) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

/** A date from a form. A plain day means that day in India: from its first moment, or (`end`) to its last. */
export function dayToDate(v, end = false) {
  if (!v) return null;
  if (typeof v === 'string' && DATE_ONLY.test(v)) return isDay(v) ? (end ? new Date(istStart(addDays(v, 1)).getTime() - 1) : istStart(v)) : null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** The days from `from` to `to` inclusive, as YYYY-MM-DD. */
export function daysBetween(from, to) {
  const out = [];
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) out.push(d);
  return out;
}

/** A named period ending today: { from, to, prevFrom, prevTo } as India days. */
export function periodOf(range, from, to) {
  const today = istDay();
  let f = today;
  let t = today;
  if (range === 'week') f = addDays(today, -6);
  else if (range === 'month') f = `${today.slice(0, 8)}01`;
  else if (range === 'year') f = `${today.slice(0, 5)}01-01`;
  else if (range === 'custom' && from && to) { f = from <= to ? from : to; t = from <= to ? to : from; }
  const len = daysBetween(f, t).length;
  return { from: f, to: t, prevFrom: addDays(f, -len), prevTo: addDays(f, -1), days: len };
}

export const monthKey = (d = new Date()) => istDay(d).slice(0, 7);
