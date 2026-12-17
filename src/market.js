// US stock market (NYSE) trading calendar and settlement-date math.
// Standalone ES module: no dependencies beyond the local date/holiday helpers.
// Supported years: 1990-2100. Dates are epoch days (see dates.js).
//
// Sources (checked 2026-12-16):
// - NYSE "Holidays & Trading Hours" page, https://www.nyse.com/markets/hours-calendars
//   (2026-2028 holidays and 1:00 p.m. early closes; "New Year's Day 2028 falls on a
//   Saturday, no New Year's Day holiday is observed").
// - NYSE Rule 7.2 as quoted in SR-NYSE-2021-58 (Federal Register 2021-21742, 2021-10-05):
//   Saturday holiday -> preceding Friday, Sunday -> following Monday, unless "unusual
//   business conditions exist, such as the ending of a monthly or yearly accounting
//   period" (this is why a Saturday New Year's Day is not moved to Dec 31). Juneteenth
//   added from 2022.
// - Historical rules and one-off closures cross-checked against pandas_market_calendars
//   (MIT), holidays/nyse.py and calendars/nyse.py on GitHub master.
// - DTC Important Notice B #23036-25 (2025-10-15), "DTC Settlement - Anticipated Holiday
//   Schedule: 2026": DTC closed on NYSE+Fed holidays; open with NO settlement on
//   Columbus Day and Veterans Day; open for only "limited settlement services" on
//   Good Friday and on 2026-07-03 (NYSE-closed days the Fed keeps open).
// - DTCC notice "National Day of Mourning for US President Jimmy Carter" (2024-12-31):
//   DTC/NSCC/FICC conduct "business as usual" settlement on 2025-01-09 while NYSE is closed.

import { parseISODate, toISO, yearOf, dow, ymd, nthWeekday, easterSunday, isWeekend, WEEKDAY_NAMES } from './dates.js';
import { closedDaysForYear } from './holidays.js';

export const MARKET_MIN_YEAR = 1990;
export const MARKET_MAX_YEAR = 2100;

const SUN = 0, MON = 1, TUE = 2, WED = 3, THU = 4, FRI = 5, SAT = 6;

export const MARKET_SOURCES = [
  'NYSE Holidays & Trading Hours, https://www.nyse.com/markets/hours-calendars (checked 2026-12-16)',
  'NYSE Rule 7.2 (Holidays), as amended by SR-NYSE-2021-58, Federal Register 2021-21742',
  'pandas_market_calendars (MIT) NYSE rules, used to cross-check pre-2020 history',
];
export const SETTLEMENT_SOURCES = [
  'SEC Rule 15c6-1 (17 CFR 240.15c6-1): T+1 standard settlement, compliance date 2024-05-28 (T+2 from 2017-09-05, T+3 from 1995-06-07)',
  'DTC Important Notice B #23036-25, DTC Settlement - Anticipated Holiday Schedule: 2026',
  'DTCC notice, National Day of Mourning for US President Jimmy Carter (2024-12-31)',
];

// ---- unscheduled full-day closures (1990+) ------------------------------
// settles: whether DTC settlement still ran that day. Only 2025-01-09 is confirmed by a
// DTCC notice; the others are assumed to follow the same practice (Fed was open).
export const SPECIAL_CLOSURES = [
  { date: '1994-04-27', reason: 'Funeral of former President Richard Nixon' },
  { date: '2001-09-11', reason: 'September 11 attacks' },
  { date: '2001-09-12', reason: 'September 11 attacks' },
  { date: '2001-09-13', reason: 'September 11 attacks' },
  { date: '2001-09-14', reason: 'September 11 attacks' },
  { date: '2004-06-11', reason: 'National Day of Mourning for former President Ronald Reagan' },
  { date: '2007-01-02', reason: 'National Day of Mourning for former President Gerald Ford' },
  { date: '2012-10-29', reason: 'Hurricane Sandy' },
  { date: '2012-10-30', reason: 'Hurricane Sandy' },
  { date: '2018-12-05', reason: 'National Day of Mourning for former President George H.W. Bush' },
  { date: '2025-01-09', reason: 'National Day of Mourning for former President Jimmy Carter', settlement_verified: true },
];

// ---- one-off early closes and late opens (1990+), times ET --------------
export const SPECIAL_EARLY_CLOSES = [
  { date: '1994-02-11', close: '14:30', reason: 'Snowstorm' },
  { date: '1996-01-08', close: '14:00', reason: 'Snowstorm' },
  { date: '1997-10-27', close: '15:30', reason: 'Circuit breaker triggered' },
  { date: '1997-12-26', close: '13:00', reason: 'Day after Christmas' },
  { date: '2003-12-26', close: '13:00', reason: 'Day after Christmas' },
  { date: '2005-06-01', close: '15:56', reason: 'Systems communication problem' },
];
export const SPECIAL_LATE_OPENS = [
  { date: '1990-12-27', open: '09:31', reason: 'Con Edison transformer explosion' },
  { date: '1991-01-17', open: '09:31', reason: 'Moment of silence for troops in the Gulf' },
  { date: '1991-02-25', open: '09:31', reason: 'Moment of silence for troops in the Gulf' },
  { date: '1995-12-18', open: '10:30', reason: 'Computer systems troubles' },
  { date: '1996-01-08', open: '11:00', reason: 'Snowstorm' },
  { date: '2001-09-17', open: '09:33', reason: 'Moment of silence for September 11 victims' },
  { date: '2001-10-08', open: '09:31', reason: 'Moment of silence for Operation Enduring Freedom troops' },
  { date: '2002-09-11', open: '12:00', reason: 'First anniversary of September 11' },
  { date: '2003-03-20', open: '09:32', reason: 'Moment of silence for Operation Iraqi Freedom' },
  { date: '2004-06-07', open: '09:32', reason: 'Moment of silence for former President Ronald Reagan' },
  { date: '2006-12-27', open: '09:32', reason: 'Moment of silence for former President Gerald Ford' },
];

const byDay = (list) => new Map(list.map((e) => [parseISODate(e.date), e]));
const SPECIAL_CLOSURE_MAP = byDay(SPECIAL_CLOSURES);
const SPECIAL_EARLY_MAP = byDay(SPECIAL_EARLY_CLOSES);
const SPECIAL_LATE_MAP = byDay(SPECIAL_LATE_OPENS);

// ---- scheduled holidays by rule ----------------------------------------
// NYSE Rule 7.2: Saturday -> Friday, Sunday -> Monday; New Year's Day on a Saturday is
// not observed (year-end accounting-period exception).
function nyseObserve(day) {
  const w = dow(day);
  if (w === SAT) return day - 1;
  if (w === SUN) return day + 1;
  return day;
}

const holidayCache = new Map();

// Map<epochDay, holidayName> of scheduled NYSE full-day holidays in year y.
export function nyseHolidays(y) {
  if (holidayCache.has(y)) return holidayCache.get(y);
  const m = new Map();
  const add = (day, name) => m.set(day, name);
  const ny = ymd(y, 1, 1);
  if (dow(ny) !== SAT) add(nyseObserve(ny), "New Year's Day");
  if (y >= 1998) add(nthWeekday(y, 1, MON, 3), 'Martin Luther King, Jr. Day');
  add(nthWeekday(y, 2, MON, 3), "Washington's Birthday");
  add(easterSunday(y) - 2, 'Good Friday');
  add(nthWeekday(y, 5, MON, -1), 'Memorial Day');
  if (y >= 2022) add(nyseObserve(ymd(y, 6, 19)), 'Juneteenth National Independence Day');
  add(nyseObserve(ymd(y, 7, 4)), 'Independence Day');
  add(nthWeekday(y, 9, MON, 1), 'Labor Day');
  add(nthWeekday(y, 11, THU, 4), 'Thanksgiving Day');
  add(nyseObserve(ymd(y, 12, 25)), 'Christmas Day');
  holidayCache.set(y, m);
  return m;
}

// Scheduled 1:00 p.m. (2:00 p.m. before 1993) early closes by rule.
function ruleEarlyClose(day) {
  const y = yearOf(day);
  const w = dow(day);
  const thanksgiving = nthWeekday(y, 11, THU, 4);
  if (day === thanksgiving + 1 && y >= 1992) {
    return { close: y >= 1993 ? '13:00' : '14:00', reason: 'Day after Thanksgiving' };
  }
  if (day === ymd(y, 12, 24) && w >= MON && w <= THU) {
    return { close: y >= 1993 ? '13:00' : '14:00', reason: 'Christmas Eve' };
  }
  if (y >= 1995) {
    // Day before Independence Day when July 4 falls Tue-Fri (Wednesday July 3 only from 2013).
    if (day === ymd(y, 7, 3) && (w === MON || w === TUE || w === THU || (w === WED && y >= 2013))) {
      return { close: '13:00', reason: 'Day before Independence Day' };
    }
    // 1996-2012: when July 4 was a Thursday the early close was Friday July 5 instead.
    if (y >= 1996 && y <= 2012 && day === ymd(y, 7, 5) && w === FRI) {
      return { close: '13:00', reason: 'Day after Independence Day' };
    }
  }
  return null;
}

function checkYear(day, what = 'date') {
  const y = yearOf(day);
  if (y < MARKET_MIN_YEAR || y > MARKET_MAX_YEAR) {
    throw new RangeError(`${what} must be between ${MARKET_MIN_YEAR}-01-01 and ${MARKET_MAX_YEAR}-12-31`);
  }
}

function parseMarketDate(s, field) {
  // parseISODate enforces 1971-2100; narrow to the market range.
  const day = parseISODate(s, field);
  checkYear(day, field);
  return day;
}

// Why the market is closed on `day`, or null when it trades.
export function closureReason(day) {
  if (isWeekend(day)) return { reason: 'weekend', name: WEEKDAY_NAMES[dow(day)] };
  const h = nyseHolidays(yearOf(day)).get(day);
  if (h) return { reason: 'holiday', name: h };
  const s = SPECIAL_CLOSURE_MAP.get(day);
  if (s) return { reason: 'special_closure', name: s.reason };
  return null;
}

export function isTradingDayN(day) {
  return closureReason(day) === null;
}

// {open, close, early_close_reason?, late_open_reason?} in ET for a trading day.
function sessionFor(day) {
  let open = '09:30', close = '16:00';
  const out = {};
  const e = SPECIAL_EARLY_MAP.get(day) || ruleEarlyClose(day);
  if (e) { close = e.close; out.early_close_reason = e.reason; }
  const l = SPECIAL_LATE_MAP.get(day);
  if (l) { open = l.open; out.late_open_reason = l.reason; }
  return { open, close, ...out };
}

// US Eastern daylight time (Energy Policy Act of 2005 from 2007; 1987-2006 rules before).
export function isEasternDST(day) {
  const y = yearOf(day);
  const start = y >= 2007 ? nthWeekday(y, 3, SUN, 2) : nthWeekday(y, 4, SUN, 1);
  const end = y >= 2007 ? nthWeekday(y, 11, SUN, 1) : nthWeekday(y, 10, SUN, -1);
  return day >= start && day < end;
}

function toUTC(day, hhmm) {
  const offset = isEasternDST(day) ? 4 : 5;
  const [h, m] = hhmm.split(':').map(Number);
  return new Date((day * 1440 + (h + offset) * 60 + m) * 60000).toISOString().replace('.000Z', 'Z');
}

// Settlement day: Mon-Fri, not a scheduled NYSE holiday and not a Federal Reserve holiday.
// Unscheduled NYSE closures do not stop settlement (DTCC, 2025-01-09).
function settlementBlocker(day) {
  if (isWeekend(day)) return 'weekend';
  const h = nyseHolidays(yearOf(day)).get(day);
  if (h) return `NYSE holiday: ${h}`;
  const fed = closedDaysForYear(yearOf(day), null, 'bank').get(day);
  if (fed) return `Federal Reserve holiday: ${fed.join(', ')}`;
  return null;
}

export function standardCycleFor(day) {
  if (day >= ymd(2024, 5, 28)) return 'T+1';
  if (day >= ymd(2017, 9, 5)) return 'T+2';
  if (day >= ymd(1995, 6, 7)) return 'T+3';
  return 'T+5';
}

// ---- operations (input objects, as the REST/MCP layer passes them) -------

export function isTradingDay(input) {
  const day = parseMarketDate(input.date, 'date');
  const c = closureReason(day);
  const out = {
    date: toISO(day),
    weekday: WEEKDAY_NAMES[dow(day)],
    is_trading_day: c === null,
    reason: c ? c.reason : null,
    holiday: c && c.reason !== 'weekend' ? c.name : null,
  };
  if (!c) {
    const s = sessionFor(day);
    out.early_close = s.close !== '16:00';
    if (out.early_close) out.close_et = s.close;
    if (s.early_close_reason) out.early_close_reason = s.early_close_reason;
    if (s.late_open_reason) { out.late_open_et = s.open; out.late_open_reason = s.late_open_reason; }
  }
  out.exchange = 'NYSE';
  return out;
}

export function nextTradingDay(input) {
  const start = parseMarketDate(input.date, 'date');
  const dir = String(input.direction || 'next').toLowerCase();
  if (dir !== 'next' && dir !== 'previous') throw new RangeError('direction must be "next" or "previous"');
  const step = dir === 'previous' ? -1 : 1;
  let day = start + step;
  for (;; day += step) {
    checkYear(day, 'result');
    if (isTradingDayN(day)) break;
  }
  const s = sessionFor(day);
  return {
    date: toISO(start),
    direction: dir,
    result: toISO(day),
    result_weekday: WEEKDAY_NAMES[dow(day)],
    result_close_et: s.close,
    convention: 'Strictly after (or before) the given date; the given date itself is never returned.',
    exchange: 'NYSE',
  };
}

export function tradingDaysBetween(input) {
  const a = parseMarketDate(input.start, 'start');
  const b = parseMarketDate(input.end, 'end');
  const sign = b < a ? -1 : 1;
  const lo = Math.min(a, b), hi = Math.max(a, b);
  let count = 0;
  const closures = [];
  for (let d = lo + 1; d <= hi; d++) {
    const c = closureReason(d);
    if (!c) count++;
    else if (c.reason !== 'weekend' && closures.length < 200) closures.push({ date: toISO(d), reason: c.reason, name: c.name });
  }
  const loTrades = isTradingDayN(lo) ? 1 : 0;
  return {
    start: toISO(a),
    end: toISO(b),
    trading_days: sign * count,
    trading_days_inclusive: sign * (count + loTrades),
    calendar_days: b - a,
    weekday_closures: closures,
    convention: 'trading_days counts days after start up to and including end (start excluded). Negative when end is before start. trading_days_inclusive also counts the earlier date if it is a trading day.',
    exchange: 'NYSE',
  };
}

export function marketHours(input) {
  const day = parseMarketDate(input.date, 'date');
  const c = closureReason(day);
  const base = { date: toISO(day), weekday: WEEKDAY_NAMES[dow(day)], exchange: 'NYSE', timezone: 'America/New_York' };
  if (c) {
    return { ...base, status: 'closed', reason: c.reason, holiday: c.reason === 'weekend' ? null : c.name, open_et: null, close_et: null };
  }
  const s = sessionFor(day);
  const out = {
    ...base,
    status: s.close !== '16:00' ? 'early_close' : (s.late_open_reason ? 'late_open' : 'open'),
    open_et: s.open,
    close_et: s.close,
    open_utc: toUTC(day, s.open),
    close_utc: toUTC(day, s.close),
    utc_offset: isEasternDST(day) ? '-04:00' : '-05:00',
  };
  if (s.early_close_reason) out.early_close_reason = s.early_close_reason;
  if (s.late_open_reason) out.late_open_reason = s.late_open_reason;
  out.note = 'Core trading session for NYSE-listed stocks. Pre-market and late sessions on NYSE Arca/American/National are not shown.';
  return out;
}

const CYCLES = { 'T+1': 1, 'T+2': 2, 'T+3': 3 };

export function settlementDate(input) {
  const trade = parseMarketDate(input.trade_date, 'trade_date');
  const cycle = String(input.cycle || 'T+1').toUpperCase().replace(/\s/g, '');
  const n = CYCLES[cycle];
  if (!n) throw new RangeError('cycle must be "T+1", "T+2" or "T+3"');
  const c = closureReason(trade);
  if (c) throw new RangeError(`trade_date ${toISO(trade)} is not an NYSE trading day (${c.reason}: ${c.name})`);
  let day = trade, remaining = n;
  const skipped = [];
  while (remaining > 0) {
    day++;
    checkYear(day, 'settlement date');
    const blocker = settlementBlocker(day);
    if (blocker) { if (blocker !== 'weekend') skipped.push({ date: toISO(day), reason: blocker }); continue; }
    remaining--;
  }
  const standard = standardCycleFor(trade);
  const out = {
    trade_date: toISO(trade),
    cycle,
    settlement_date: toISO(day),
    settlement_weekday: WEEKDAY_NAMES[dow(day)],
    days_skipped: skipped,
    standard_cycle_on_trade_date: standard,
    convention: 'Settlement days are Mon-Fri days that are neither a scheduled NYSE holiday nor a Federal Reserve bank holiday (DTC closed, or open without settlement, e.g. Columbus Day and Veterans Day). Unscheduled NYSE closures such as national days of mourning do not stop settlement. The trade date must be an NYSE trading day.',
    sources: SETTLEMENT_SOURCES,
  };
  if (standard !== cycle) out.warning = `The SEC Rule 15c6-1 standard cycle for this trade date is ${standard}, not ${cycle}.`;
  return out;
}

export function listMarketHolidays(input) {
  const y = typeof input.year === 'number' ? input.year : Number(String(input.year ?? '').trim());
  if (!Number.isInteger(y) || y < MARKET_MIN_YEAR || y > MARKET_MAX_YEAR) {
    throw new RangeError(`year must be an integer between ${MARKET_MIN_YEAR} and ${MARKET_MAX_YEAR}`);
  }
  const closures = [];
  for (const [day, name] of nyseHolidays(y)) closures.push({ date: toISO(day), weekday: WEEKDAY_NAMES[dow(day)], name, type: 'holiday' });
  for (const [day, e] of SPECIAL_CLOSURE_MAP) if (yearOf(day) === y) closures.push({ date: e.date, weekday: WEEKDAY_NAMES[dow(day)], name: e.reason, type: 'special_closure' });
  closures.sort((a, b) => (a.date < b.date ? -1 : 1));
  const early = [];
  for (let d = ymd(y, 1, 1); d <= ymd(y, 12, 31); d++) {
    if (!isTradingDayN(d)) continue;
    const s = sessionFor(d);
    if (s.close !== '16:00') early.push({ date: toISO(d), weekday: WEEKDAY_NAMES[dow(d)], close_et: s.close, reason: s.early_close_reason });
  }
  return {
    year: y,
    exchange: 'NYSE',
    closures,
    early_closes: early,
    weekend_rule: "NYSE Rule 7.2: a holiday on Saturday closes the preceding Friday, on Sunday the following Monday. New Year's Day on a Saturday is not observed (year-end accounting period).",
    sources: MARKET_SOURCES,
  };
}

// ---- operation definitions (same shape as tools.js OPERATIONS) ----------
const DATE = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: `Date in YYYY-MM-DD (${MARKET_MIN_YEAR}-${MARKET_MAX_YEAR})` };

export const marketTools = [
  {
    name: 'is_trading_day', path: '/v1/market/is-trading-day', fn: isTradingDay,
    description: 'Check whether the U.S. stock market (NYSE) is open on a date, why not (weekend, holiday or special closure), and whether it closes early.',
    input: { type: 'object', properties: { date: DATE }, required: ['date'] },
  },
  {
    name: 'next_trading_day', path: '/v1/market/next-trading-day', fn: nextTradingDay,
    description: 'Find the next (or previous) NYSE trading day strictly after (or before) a date.',
    input: { type: 'object', properties: { date: DATE, direction: { type: 'string', enum: ['next', 'previous'], default: 'next' } }, required: ['date'] },
  },
  {
    name: 'trading_days_between', path: '/v1/market/trading-days-between', fn: tradingDaysBetween,
    description: 'Count NYSE trading days between two dates (start excluded, end included; negative if end is before start).',
    input: { type: 'object', properties: { start: DATE, end: DATE }, required: ['start', 'end'] },
  },
  {
    name: 'market_hours', path: '/v1/market/hours', fn: marketHours,
    description: 'NYSE core session open and close for a date, in Eastern Time and UTC, or closed with the reason; flags 1:00 p.m. early closes.',
    input: { type: 'object', properties: { date: DATE }, required: ['date'] },
  },
  {
    name: 'settlement_date', path: '/v1/market/settlement-date', fn: settlementDate,
    description: 'U.S. equity settlement date for a trade date (T+1 standard since 2024-05-28; T+2 or T+3 for older cycles). Skips weekends, NYSE holidays and Federal Reserve holidays such as Columbus Day and Veterans Day.',
    input: { type: 'object', properties: { trade_date: DATE, cycle: { type: 'string', enum: ['T+1', 'T+2', 'T+3'], default: 'T+1' } }, required: ['trade_date'] },
  },
  {
    name: 'market_holidays', path: '/v1/market/holidays', fn: listMarketHolidays,
    description: 'List NYSE full-day closures (holidays and special closures) and early closes for a year.',
    input: { type: 'object', properties: { year: { type: 'integer', minimum: MARKET_MIN_YEAR, maximum: MARKET_MAX_YEAR } }, required: ['year'] },
  },
];
