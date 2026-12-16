import { DAYS } from '../lib/validate.js';
import { addDays, istDay } from '../lib/dates.js';

/** The weekday name of an India day (YYYY-MM-DD). */
const dayName = ymd => DAYS[(new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7];

/** HH:MM in India time. */
const istTime = d => new Date(d.getTime() + 330 * 60000).toISOString().slice(11, 16);

/** One weekday's hours: the per-day schedule when there is one, else the outlet's general hours. */
export const hoursOn = (o, day) =>
  o.outletTimings?.[day] || { isOpen: o.openDays.includes(day), openingTime: o.openingTime, closingTime: o.closingTime };

/**
 * Whether the outlet's schedule has it open at `now` (India time). Hours that close before they open run past
 * midnight, so early in the morning the day before still counts. A holiday closes the day it is on.
 */
export function isOpenAt(o, now = new Date()) {
  const today = istDay(now);
  const time = istTime(now);
  const shift = ymd => {
    const h = hoursOn(o, dayName(ymd));
    return h.isOpen && !(o.holidays || []).includes(ymd) ? h : null;
  };
  const t = shift(today);
  if (t && (t.closingTime > t.openingTime ? time >= t.openingTime && time < t.closingTime : time >= t.openingTime)) return true;
  const y = shift(addDays(today, -1));
  return !!y && y.closingTime <= y.openingTime && time < y.closingTime;
}
