// Business-day arithmetic. A business day is Monday-Friday that is not an
// observed federal holiday and (when a state is given) not an observed state
// holiday marked as a non-business day.

import { parseISODate, toISO, yearOf, isWeekend, dow, WEEKDAY_NAMES, countWeekdaysInclusive, MIN_YEAR, MAX_YEAR } from './dates.js';
import { closedDaysForYear, holidaysForYear, normalizeState, normalizeCalendar, formatHoliday, STATES, FEDERAL_SOURCE } from './holidays.js';

export const MAX_ABS_DAYS = 5000;

function opts(input) {
  return {
    state: normalizeState(input.state),
    calendar: normalizeCalendar(input.calendar),
    includeOptional: parseBool(input.include_optional),
  };
}

function parseBool(v) {
  if (v === true) return true;
  if (v === undefined || v === null || v === false || v === '') return false;
  const s = String(v).toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes') return true;
  if (s === 'false' || s === '0' || s === 'no') return false;
  throw new RangeError('include_optional must be true or false');
}

function holidayNamesOn(day, o) {
  const y = yearOf(day);
  if (y < MIN_YEAR - 1 || y > MAX_YEAR + 1) throw new RangeError(`Result falls outside supported years ${MIN_YEAR}-${MAX_YEAR}`);
  return closedDaysForYear(y, o.state, o.calendar, o.includeOptional).get(day) || null;
}

function isBiz(day, o) {
  return !isWeekend(day) && !holidayNamesOn(day, o);
}

function describe(o) {
  return { state: o.state, calendar: o.calendar, include_optional: o.includeOptional };
}

function checkRange(day) {
  const y = yearOf(day);
  if (y < MIN_YEAR || y > MAX_YEAR) throw new RangeError(`Result falls outside supported years ${MIN_YEAR}-${MAX_YEAR}`);
}

export function isBusinessDay(input) {
  const o = opts(input);
  const day = parseISODate(input.date, 'date');
  const names = holidayNamesOn(day, o);
  const weekend = isWeekend(day);
  let reason = null;
  if (weekend) reason = 'weekend';
  else if (names) reason = 'holiday';
  return {
    date: toISO(day),
    weekday: WEEKDAY_NAMES[dow(day)],
    is_business_day: !weekend && !names,
    reason,
    holidays: names || [],
    ...describe(o),
  };
}

export function addBusinessDays(input) {
  const o = opts(input);
  const start = parseISODate(input.date, 'date');
  const n = parseInteger(input.days, 'days');
  if (Math.abs(n) > MAX_ABS_DAYS) throw new RangeError(`days must be between -${MAX_ABS_DAYS} and ${MAX_ABS_DAYS}`);
  const step = n < 0 ? -1 : 1;
  let day = start;
  let remaining = Math.abs(n);
  const skipped = [];
  while (remaining > 0) {
    day += step;
    checkRange(day);
    if (isWeekend(day)) continue;
    const names = holidayNamesOn(day, o);
    if (names) { skipped.push({ date: toISO(day), holidays: names }); continue; }
    remaining--;
  }
  return {
    start: toISO(start),
    days: n,
    result: toISO(day),
    result_weekday: WEEKDAY_NAMES[dow(day)],
    start_is_business_day: isBiz(start, o),
    holidays_skipped: skipped,
    convention: 'The start date is not counted; each following business day counts as 1. days=0 returns the start date unchanged.',
    ...describe(o),
  };
}

export function businessDaysBetween(input) {
  const o = opts(input);
  const a = parseISODate(input.start, 'start');
  const b = parseISODate(input.end, 'end');
  const sign = b < a ? -1 : 1;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  // Count business days in (lo, hi]: weekdays minus weekday holidays.
  let count = countWeekdaysInclusive(lo + 1, hi);
  const holidaysInRange = [];
  for (let y = yearOf(lo); y <= yearOf(hi); y++) {
    for (const [day, names] of closedDaysForYear(y, o.state, o.calendar, o.includeOptional)) {
      if (day > lo && day <= hi && !isWeekend(day)) {
        count--;
        holidaysInRange.push({ date: toISO(day), holidays: names });
      }
    }
  }
  holidaysInRange.sort((x, y) => (x.date < y.date ? -1 : 1));
  const loBiz = isBiz(lo, o) ? 1 : 0;
  return {
    start: toISO(a),
    end: toISO(b),
    business_days: sign * count,
    business_days_inclusive: sign * (count + loBiz),
    calendar_days: b - a,
    holidays_on_weekdays: holidaysInRange.length <= 200 ? holidaysInRange : undefined,
    convention: 'business_days counts days after start up to and including end (start excluded). Negative when end is before start. business_days_inclusive also counts the earlier date if it is a business day.',
    ...describe(o),
  };
}

export function nextBusinessDay(input) {
  const o = opts(input);
  const start = parseISODate(input.date, 'date');
  const dir = String(input.direction || 'next').toLowerCase();
  if (dir !== 'next' && dir !== 'previous') throw new RangeError('direction must be "next" or "previous"');
  const step = dir === 'previous' ? -1 : 1;
  let day = start + step;
  for (let i = 0; i < 30; i++, day += step) {
    checkRange(day);
    if (isBiz(day, o)) break;
  }
  return {
    date: toISO(start),
    direction: dir,
    result: toISO(day),
    result_weekday: WEEKDAY_NAMES[dow(day)],
    convention: 'Strictly after (or before) the given date; the given date itself is never returned.',
    ...describe(o),
  };
}

export function listHolidays(input) {
  const o = opts(input);
  const y = parseInteger(input.year, 'year');
  if (y < MIN_YEAR || y > MAX_YEAR) throw new RangeError(`year must be between ${MIN_YEAR} and ${MAX_YEAR}`);
  const list = holidaysForYear(y, o.state, o.calendar).map(formatHoliday);
  const out = {
    year: y,
    ...describe(o),
    holidays: list,
    federal_source: FEDERAL_SOURCE,
    weekend_rule: o.calendar === 'bank'
      ? 'Federal Reserve rule: a holiday on Sunday is observed Monday; a holiday on Saturday is not observed.'
      : 'Federal (OPM) rule: a holiday on Saturday is observed the preceding Friday; on Sunday, the following Monday.',
    note: 'Entries are included when either the actual date or the observed date falls in the requested year.',
  };
  if (o.state) {
    const s = STATES[o.state];
    out.state_name = s.name;
    out.state_source = s.source;
    if (s.notes) out.state_notes = s.notes;
  }
  return out;
}

function parseInteger(v, field) {
  if (typeof v === 'number' && Number.isInteger(v)) return v;
  if (typeof v === 'string' && /^[+-]?\d{1,6}$/.test(v.trim())) return Number(v.trim());
  throw new RangeError(`${field} must be an integer`);
}
