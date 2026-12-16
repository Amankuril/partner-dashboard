import test from 'node:test';
import assert from 'node:assert/strict';
import { isOpenAt } from '../src/services/hours.js';
import { DAYS } from '../src/lib/validate.js';

/** An India-time moment. 2026-01-05 is a Monday. */
const at = (day, time) => new Date(`${day}T${time}:00+05:30`);
const [MON, TUE, SUN] = [DAYS[0], DAYS[1], DAYS[6]];
const outlet = x => ({ openDays: DAYS, openingTime: '09:00', closingTime: '23:00', holidays: [], ...x });

test('open from the opening time until just before the closing time', () => {
  const o = outlet();
  assert.equal(isOpenAt(o, at('2026-01-05', '08:59')), false);
  assert.equal(isOpenAt(o, at('2026-01-05', '09:00')), true);
  assert.equal(isOpenAt(o, at('2026-01-05', '22:59')), true);
  assert.equal(isOpenAt(o, at('2026-01-05', '23:00')), false);
});

test('closed on days off, by the India weekday', () => {
  const o = outlet({ openDays: [MON], openingTime: '00:00', closingTime: '23:59' });
  // 01:00 on Monday in India is still Sunday in UTC
  assert.equal(isOpenAt(o, at('2026-01-05', '01:00')), true);
  assert.equal(isOpenAt(o, at('2026-01-06', '01:00')), false);
});

test('overnight hours run into the next morning', () => {
  const o = outlet({ openDays: [SUN], openingTime: '18:00', closingTime: '02:00' });
  assert.equal(isOpenAt(o, at('2026-01-04', '01:00')), false);
  assert.equal(isOpenAt(o, at('2026-01-04', '20:00')), true);
  assert.equal(isOpenAt(o, at('2026-01-05', '01:59')), true);
  assert.equal(isOpenAt(o, at('2026-01-05', '02:00')), false);
});

test('a holiday closes the shift that starts on it, not the end of the night before', () => {
  const o = outlet({ openingTime: '18:00', closingTime: '02:00', holidays: ['2026-01-05'] });
  assert.equal(isOpenAt(o, at('2026-01-05', '01:00')), true);
  assert.equal(isOpenAt(o, at('2026-01-05', '20:00')), false);
  assert.equal(isOpenAt(o, at('2026-01-06', '01:00')), false);
});

test("a day's own schedule wins over the general hours", () => {
  const o = outlet({ outletTimings: { [MON]: { isOpen: true, openingTime: '12:00', closingTime: '15:00' }, [TUE]: { isOpen: false } } });
  assert.equal(isOpenAt(o, at('2026-01-05', '10:00')), false);
  assert.equal(isOpenAt(o, at('2026-01-05', '12:30')), true);
  assert.equal(isOpenAt(o, at('2026-01-06', '12:30')), false);
});
