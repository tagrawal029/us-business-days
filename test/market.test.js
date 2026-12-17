import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isTradingDay, nextTradingDay, tradingDaysBetween, marketHours, settlementDate, listMarketHolidays,
  marketTools, nyseHolidays,
} from '../src/market.js';
import { toISO } from '../src/dates.js';

const holidays = (y) => [...nyseHolidays(y).keys()].sort((a, b) => a - b).map(toISO);
const earlyCloses = (y) => listMarketHolidays({ year: y }).early_closes.map((e) => `${e.date} ${e.close_et}`);

// Published on https://www.nyse.com/markets/hours-calendars (fetched 2026-12-16).
test('NYSE 2026 holidays match published calendar', () => {
  assert.deepEqual(holidays(2026), [
    '2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19',
    '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
  ]);
});

test('NYSE 2026 early closes: Nov 27 and Dec 24 at 1:00 p.m. (no July early close)', () => {
  assert.deepEqual(earlyCloses(2026), ['2026-11-27 13:00', '2026-12-24 13:00']);
});

test('NYSE 2027 holidays match published calendar', () => {
  assert.deepEqual(holidays(2027), [
    '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18',
    '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24',
  ]);
});

test('NYSE 2027 early closes: only Nov 26 (Dec 24 is the Christmas holiday)', () => {
  assert.deepEqual(earlyCloses(2027), ['2027-11-26 13:00']);
});

test('NYSE 2028: New Year on Saturday not observed; Jul 3 and Nov 24 early closes', () => {
  assert.deepEqual(holidays(2028), [
    '2028-01-17', '2028-02-21', '2028-04-14', '2028-05-29', '2028-06-19',
    '2028-07-04', '2028-09-04', '2028-11-23', '2028-12-25',
  ]);
  assert.equal(isTradingDay({ date: '2027-12-31' }).is_trading_day, true);
  assert.deepEqual(earlyCloses(2028), ['2028-07-03 13:00', '2028-11-24 13:00']);
});

test('historical rule edges', () => {
  assert.equal(isTradingDay({ date: '1997-01-20' }).is_trading_day, true); // MLK not yet a holiday
  assert.equal(isTradingDay({ date: '1998-01-19' }).is_trading_day, false);
  assert.equal(isTradingDay({ date: '2021-06-18' }).is_trading_day, true); // Juneteenth from 2022
  assert.equal(isTradingDay({ date: '2022-06-20' }).holiday, 'Juneteenth National Independence Day');
  assert.equal(isTradingDay({ date: '2010-12-31' }).is_trading_day, true); // 2011-01-01 Saturday
  assert.equal(isTradingDay({ date: '2012-01-02' }).is_trading_day, false); // Sunday -> Monday
  assert.equal(marketHours({ date: '2019-07-03' }).close_et, '13:00'); // Wednesday, post-2013
  assert.equal(marketHours({ date: '2002-07-05' }).close_et, '13:00'); // Friday after, pre-2013
  assert.equal(marketHours({ date: '2002-07-03' }).close_et, '16:00');
  assert.equal(marketHours({ date: '2022-07-01' }).status, 'open'); // July 4 Monday: no early close
  assert.equal(marketHours({ date: '1991-11-29' }).status, 'open');
  assert.equal(marketHours({ date: '1992-11-27' }).close_et, '14:00');
  assert.equal(marketHours({ date: '1996-01-08' }).open_et, '11:00');
});

test('special closures', () => {
  for (const d of ['2001-09-11', '2001-09-14', '2004-06-11', '2007-01-02', '2012-10-29', '2012-10-30', '2018-12-05', '2025-01-09']) {
    const r = isTradingDay({ date: d });
    assert.equal(r.is_trading_day, false, d);
    assert.equal(r.reason, 'special_closure', d);
  }
});

test('market_hours: regular day in EST and EDT, closed day', () => {
  const winter = marketHours({ date: '2026-12-16' });
  assert.equal(winter.status, 'open');
  assert.equal(winter.open_utc, '2026-12-16T14:30:00Z');
  assert.equal(winter.close_utc, '2026-12-16T21:00:00Z');
  const summer = marketHours({ date: '2026-07-02' });
  assert.equal(summer.open_utc, '2026-07-02T13:30:00Z');
  const early = marketHours({ date: '2026-11-27' });
  assert.equal(early.status, 'early_close');
  assert.equal(early.close_utc, '2026-11-27T18:00:00Z');
  const closed = marketHours({ date: '2026-04-03' });
  assert.equal(closed.status, 'closed');
  assert.equal(closed.holiday, 'Good Friday');
});

test('next_trading_day and trading_days_between', () => {
  assert.equal(nextTradingDay({ date: '2026-12-24' }).result, '2026-12-28');
  assert.equal(nextTradingDay({ date: '2027-01-01', direction: 'previous' }).result, '2026-12-31');
  assert.equal(nextTradingDay({ date: '2026-10-09' }).result, '2026-10-12'); // Columbus Day trades
  const r = tradingDaysBetween({ start: '2026-01-01', end: '2026-12-31' });
  assert.equal(r.trading_days, 251); // 261 weekdays - 10 holidays
  assert.equal(tradingDaysBetween({ start: '2026-12-31', end: '2026-01-01' }).trading_days, -251);
  assert.equal(tradingDaysBetween({ start: '2027-01-01', end: '2027-12-31' }).trading_days, 251);
});

test('settlement_date T+1 / T+2', () => {
  assert.equal(settlementDate({ trade_date: '2026-12-16' }).settlement_date, '2026-12-17');
  assert.equal(settlementDate({ trade_date: '2026-12-24' }).settlement_date, '2026-12-28');
  // Columbus Day / Veterans Day: NYSE open, Fed closed -> no settlement that day
  assert.equal(settlementDate({ trade_date: '2026-10-09' }).settlement_date, '2026-10-13');
  assert.equal(settlementDate({ trade_date: '2026-10-12' }).settlement_date, '2026-10-13');
  assert.equal(settlementDate({ trade_date: '2026-11-10' }).settlement_date, '2026-11-12');
  // Good Friday (NYSE holiday): Thursday trade settles Monday
  assert.equal(settlementDate({ trade_date: '2026-04-02' }).settlement_date, '2026-04-06');
  // Unscheduled closure 2025-01-09: DTC settled as usual
  assert.equal(settlementDate({ trade_date: '2025-01-08' }).settlement_date, '2025-01-09');
  // T+2
  assert.equal(settlementDate({ trade_date: '2026-12-23', cycle: 'T+2' }).settlement_date, '2026-12-28');
  const old = settlementDate({ trade_date: '2024-05-24', cycle: 'T+2' });
  assert.equal(old.settlement_date, '2024-05-29');
  assert.equal(old.warning, undefined);
  assert.match(settlementDate({ trade_date: '2024-05-24' }).warning, /T\+2/);
  assert.throws(() => settlementDate({ trade_date: '2026-12-25' }), /not an NYSE trading day/);
  assert.throws(() => settlementDate({ trade_date: '2026-12-16', cycle: 'T+9' }), /cycle/);
});

test('input validation and range', () => {
  assert.throws(() => isTradingDay({ date: '1989-12-29' }), RangeError);
  assert.throws(() => isTradingDay({ date: '2026-02-30' }), RangeError);
  assert.throws(() => nextTradingDay({ date: '2026-01-02', direction: 'sideways' }), RangeError);
  assert.throws(() => nextTradingDay({ date: '2100-12-31' }), RangeError);
  assert.doesNotThrow(() => listMarketHolidays({ year: 2100 }));
});

test('marketTools shape matches tools.js entries', () => {
  assert.equal(marketTools.length, 6);
  for (const t of marketTools) {
    assert.equal(typeof t.name, 'string');
    assert.match(t.path, /^\/v1\/market\//);
    assert.equal(typeof t.fn, 'function');
    assert.equal(typeof t.description, 'string');
    assert.equal(t.input.type, 'object');
  }
});
