// Pure date helpers. Dates are handled as integer "epoch days" (days since
// 1970-01-01, UTC) so there is no time-zone or DST ambiguity anywhere.

const MS_PER_DAY = 86400000;

export const MIN_YEAR = 1971; // Uniform Monday Holiday Act took effect in 1971
export const MAX_YEAR = 2100;

export function ymd(y, m, d) {
  // m is 1-12. Date.UTC normalises overflow (e.g. day 0 = last day of prior month).
  return Math.round(Date.UTC(y, m - 1, d) / MS_PER_DAY);
}

export function toISO(day) {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

export function yearOf(day) {
  return new Date(day * MS_PER_DAY).getUTCFullYear();
}

// 0 = Sunday ... 6 = Saturday. 1970-01-01 was a Thursday (4).
export function dow(day) {
  return (((day + 4) % 7) + 7) % 7;
}

export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function isWeekend(day) {
  const w = dow(day);
  return w === 0 || w === 6;
}

// Strict YYYY-MM-DD parser. Returns epoch day or throws a RangeError.
export function parseISODate(s, field = 'date') {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    throw new RangeError(`${field} must be a date in YYYY-MM-DD format`);
  }
  const y = Number(s.slice(0, 4));
  const m = Number(s.slice(5, 7));
  const d = Number(s.slice(8, 10));
  const day = ymd(y, m, d);
  if (toISO(day) !== s) throw new RangeError(`${field} is not a real calendar date: ${s}`);
  if (y < MIN_YEAR || y > MAX_YEAR) {
    throw new RangeError(`${field} year must be between ${MIN_YEAR} and ${MAX_YEAR}`);
  }
  return day;
}

// n-th weekday of a month. n = 1..5, or -1 for the last one.
export function nthWeekday(y, m, weekday, n) {
  if (n > 0) {
    const first = ymd(y, m, 1);
    const offset = (weekday - dow(first) + 7) % 7;
    return first + offset + 7 * (n - 1);
  }
  const last = ymd(y, m + 1, 0);
  const offset = (dow(last) - weekday + 7) % 7;
  return last - offset;
}

// Western (Gregorian) Easter Sunday, anonymous Gregorian algorithm.
export function easterSunday(y) {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const dayOfMonth = ((h + l - 7 * m + 114) % 31) + 1;
  return ymd(y, month, dayOfMonth);
}

// Number of Mon-Fri days in the inclusive range [a, b] (a <= b).
export function countWeekdaysInclusive(a, b) {
  if (b < a) return 0;
  const total = b - a + 1;
  const fullWeeks = Math.floor(total / 7);
  let count = fullWeeks * 5;
  const rem = total % 7;
  let w = dow(a + fullWeeks * 7);
  for (let i = 0; i < rem; i++) {
    if (w !== 0 && w !== 6) count++;
    w = (w + 1) % 7;
  }
  return count;
}
