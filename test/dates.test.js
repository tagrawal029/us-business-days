globalThis.__ALLOW_UNVERIFIED_STATES = true;
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holidaysForYear, STATES, STATE_CODES } from '../src/holidays.js';
import { addBusinessDays, businessDaysBetween, isBusinessDay, nextBusinessDay, listHolidays } from '../src/business.js';
import { easterSunday, toISO, parseISODate, countWeekdaysInclusive } from '../src/dates.js';

const observedFederal = (y, calendar = 'federal') =>
  holidaysForYear(y, null, calendar)
    .filter((h) => h.observedDay !== null && new Date(h.observedDay * 864e5).getUTCFullYear() === y)
    .map((h) => toISO(h.observedDay));

test('federal observed dates 2026', () => {
  assert.deepEqual(observedFederal(2026), [
    '2026-01-01', '2026-01-19', '2026-02-16', '2026-05-25', '2026-06-19', '2026-07-03',
    '2026-09-07', '2026-10-12', '2026-11-11', '2026-11-26', '2026-12-25',
  ]);
});

test('federal observed dates 2027 (Juneteenth Sat->Fri, July 4 Sun->Mon, Christmas Sat->Fri, New Year 2028 observed 2027-12-31)', () => {
  assert.deepEqual(observedFederal(2027), [
    '2027-01-01', '2027-01-18', '2027-02-15', '2027-05-31', '2027-06-18', '2027-07-05',
    '2027-09-06', '2027-10-11', '2027-11-11', '2027-11-25', '2027-12-24', '2027-12-31',
  ]);
});

test('federal observed dates 2028 (Veterans Day Sat->Fri; Jan 1 observed in 2027)', () => {
  assert.deepEqual(observedFederal(2028), [
    '2028-01-17', '2028-02-21', '2028-05-29', '2028-06-19', '2028-07-04',
    '2028-09-04', '2028-10-09', '2028-11-10', '2028-11-23', '2028-12-25',
  ]);
  const ny = listHolidays({ year: 2028 }).holidays.find((h) => h.date === '2028-01-01');
  assert.equal(ny.observed, '2027-12-31');
});

test('bank calendar does not move Saturday holidays', () => {
  const b = observedFederal(2027, 'bank');
  assert.ok(!b.includes('2027-12-24'));
  assert.ok(!b.includes('2027-12-31'));
  assert.ok(!b.includes('2027-06-18'));
  assert.ok(b.includes('2027-07-05')); // Sunday -> Monday still applies
  assert.equal(isBusinessDay({ date: '2027-12-24', calendar: 'bank' }).is_business_day, true);
  assert.equal(isBusinessDay({ date: '2027-12-24' }).is_business_day, false);
});

test('Juneteenth only from 2021, MLK only from 1986', () => {
  assert.ok(!observedFederal(2020).includes('2020-06-19'));
  assert.ok(observedFederal(2021).includes('2021-06-18'));
  assert.ok(!observedFederal(1985).some((d) => d.startsWith('1985-01-2')));
});

test('Easter computation', () => {
  assert.equal(toISO(easterSunday(2026)), '2026-04-05');
  assert.equal(toISO(easterSunday(2027)), '2027-03-28');
  assert.equal(toISO(easterSunday(2028)), '2028-04-16');
  assert.equal(toISO(easterSunday(2019)), '2019-04-21');
});

test('Texas holidays 2026', () => {
  const r = listHolidays({ year: 2026, state: 'TX' });
  const counted = r.holidays.filter((h) => h.level === 'state' && h.non_business_day).map((h) => [h.date, h.observed]);
  assert.deepEqual(counted, [
    ['2026-11-27', '2026-11-27'],
    ['2026-12-24', '2026-12-24'],
    ['2026-12-26', null], // Saturday, Texas does not move it
  ]);
  const optional = r.holidays.filter((h) => h.level === 'state' && !h.non_business_day).map((h) => h.date);
  assert.deepEqual(optional, ['2026-01-19', '2026-03-02', '2026-03-31', '2026-04-03', '2026-04-21', '2026-08-27']);
  assert.equal(isBusinessDay({ date: '2026-11-27', state: 'TX' }).is_business_day, false);
  assert.equal(isBusinessDay({ date: '2026-11-27' }).is_business_day, true);
  assert.equal(isBusinessDay({ date: '2026-03-02', state: 'TX' }).is_business_day, true);
  assert.equal(isBusinessDay({ date: '2026-03-02', state: 'TX', include_optional: 'true' }).is_business_day, false);
  // Columbus Day is not a TX state holiday but is federal -> still non-business.
  assert.equal(isBusinessDay({ date: '2026-10-12', state: 'TX' }).is_business_day, false);
});

test('Texas 2027 year-end: Dec 24 federal observed Christmas + TX Christmas Eve on same day', () => {
  const r = isBusinessDay({ date: '2027-12-24', state: 'TX' });
  assert.equal(r.is_business_day, false);
  assert.deepEqual(r.holidays.sort(), ['Christmas Day', 'Christmas Eve'].sort());
  assert.equal(addBusinessDays({ date: '2027-12-23', days: 1, state: 'TX' }).result, '2027-12-27');
});

test('add business days across year end', () => {
  // Dec 30 2027 (Thu) + 1 -> skips Fri Dec 31 (New Year 2028 observed), weekend -> Mon Jan 3 2028
  assert.equal(addBusinessDays({ date: '2027-12-30', days: 1 }).result, '2028-01-03');
  // 2026-12-31 (Thu) + 1 -> Jan 1 2027 Fri holiday -> Mon Jan 4
  assert.equal(addBusinessDays({ date: '2026-12-31', days: 1 }).result, '2027-01-04');
  assert.equal(addBusinessDays({ date: '2026-12-31', days: 1, state: 'TX' }).result, '2027-01-04');
});

test('negative business days', () => {
  assert.equal(addBusinessDays({ date: '2027-01-04', days: -1 }).result, '2026-12-31');
  assert.equal(addBusinessDays({ date: '2028-01-03', days: -1 }).result, '2027-12-30');
  assert.equal(addBusinessDays({ date: '2027-01-15', days: -10, state: 'TX' }).result, '2026-12-31');
  // round trip
  const fwd = addBusinessDays({ date: '2027-01-15', days: 10, state: 'TX' }).result;
  assert.equal(fwd, '2027-02-01');
  assert.equal(addBusinessDays({ date: fwd, days: -10, state: 'TX' }).result, '2027-01-15');
});

test('days=0 returns start; weekend start', () => {
  assert.equal(addBusinessDays({ date: '2027-01-16', days: 0 }).result, '2027-01-16');
  assert.equal(addBusinessDays({ date: '2027-01-16', days: 0 }).start_is_business_day, false);
  // Sat Jan 16 2027 + 1 -> Mon Jan 18 is MLK -> Tue Jan 19
  assert.equal(addBusinessDays({ date: '2027-01-16', days: 1 }).result, '2027-01-19');
});

test('business days between', () => {
  const r = businessDaysBetween({ start: '2026-12-20', end: '2027-01-10', state: 'TX' });
  assert.equal(r.business_days, 12);
  assert.equal(businessDaysBetween({ start: '2027-01-10', end: '2026-12-20', state: 'TX' }).business_days, -12);
  assert.equal(businessDaysBetween({ start: '2027-01-15', end: '2027-01-15' }).business_days, 0);
  assert.equal(businessDaysBetween({ start: '2027-01-15', end: '2027-01-15' }).business_days_inclusive, 1);
  // Whole year 2027 federal: 261 weekdays - 12 observed weekday holidays (incl. 2027-12-31) = 249
  assert.equal(businessDaysBetween({ start: '2026-12-31', end: '2027-12-31' }).business_days, 249);
  // Consistency with addBusinessDays over a long span
  const a = addBusinessDays({ date: '2026-03-10', days: 700, state: 'NY' }).result;
  assert.equal(businessDaysBetween({ start: '2026-03-10', end: a, state: 'NY' }).business_days, 700);
});

test('next/previous business day', () => {
  assert.equal(nextBusinessDay({ date: '2026-07-02' }).result, '2026-07-06'); // Jul 3 observed
  assert.equal(nextBusinessDay({ date: '2027-01-04', direction: 'previous' }).result, '2026-12-31');
  assert.equal(nextBusinessDay({ date: '2026-11-25', state: 'TX' }).result, '2026-11-30');
});

test('other states spot checks', () => {
  assert.equal(isBusinessDay({ date: '2026-04-20', state: 'MA' }).is_business_day, false); // Patriots' Day
  assert.equal(isBusinessDay({ date: '2026-07-24', state: 'UT' }).is_business_day, false); // Pioneer Day
  assert.equal(isBusinessDay({ date: '2026-02-17', state: 'LA' }).is_business_day, false); // Mardi Gras
  assert.equal(isBusinessDay({ date: '2026-11-03', state: 'HI' }).is_business_day, false); // election, even year
  assert.equal(isBusinessDay({ date: '2027-11-02', state: 'HI' }).is_business_day, true); // odd year
  assert.equal(isBusinessDay({ date: '2029-01-22', state: 'DC' }).is_business_day, true);
  assert.equal(isBusinessDay({ date: '2029-01-19', state: 'DC' }).is_business_day, true);
  assert.equal(listHolidays({ year: 2029, state: 'DC' }).holidays.find((h) => h.name === 'Inauguration Day').observed, null); // Sat, not moved
  assert.equal(listHolidays({ year: 2033, state: 'DC' }).holidays.find((h) => h.name === 'Inauguration Day').observed, '2033-01-20');
});

test('all 50 states + DC present and computable 1971-2100', () => {
  assert.equal(STATE_CODES.length, 51);
  for (const s of STATE_CODES) {
    for (const y of [1971, 2026, 2100]) {
      const r = listHolidays({ year: y, state: s });
      assert.ok(r.holidays.length >= 9, `${s} ${y}`);
    }
    assert.ok(STATES[s].source);
  }
});

test('input validation', () => {
  assert.throws(() => parseISODate('2027-02-30'), RangeError);
  assert.throws(() => parseISODate('2027/02/01'), RangeError);
  assert.throws(() => isBusinessDay({ date: '2027-01-01', state: 'ZZ' }), RangeError);
  assert.throws(() => addBusinessDays({ date: '2027-01-01', days: '1.5' }), RangeError);
  assert.throws(() => addBusinessDays({ date: '2027-01-01', days: 99999 }), RangeError);
  assert.throws(() => addBusinessDays({ date: '2100-12-30', days: 5 }), RangeError);
  assert.equal(countWeekdaysInclusive(parseISODate('2027-01-01'), parseISODate('2027-12-31')), 261);
});
