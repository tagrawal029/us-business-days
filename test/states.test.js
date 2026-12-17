// Verified-state checks against official 2026/2027 state-employee schedules (checked Dec 2026).
// No __ALLOW_UNVERIFIED_STATES here: these states must be accepted in production mode.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBusinessDay, listHolidays, addBusinessDays } from '../src/business.js';
import { VERIFIED_STATES, STATES } from '../src/holidays.js';
import { OPERATIONS } from '../src/tools.js';

const closed = (date, state, opt = {}) => assert.equal(isBusinessDay({ date, state, ...opt }).is_business_day, false, `${state} ${date} should be closed`);
const open = (date, state, opt = {}) => assert.equal(isBusinessDay({ date, state, ...opt }).is_business_day, true, `${state} ${date} should be open`);
const stateDays = (year, state) => listHolidays({ year, state }).holidays
  .filter((h) => h.level === 'state' && h.non_business_day).map((h) => h.observed);

test('verified state list and tool enum', () => {
  assert.deepEqual([...VERIFIED_STATES].sort(), ['CA', 'FL', 'GA', 'IL', 'MI', 'NC', 'NY', 'OH', 'PA', 'TX']);
  for (const op of OPERATIONS.filter((o) => !o.path.startsWith('/v1/market/'))) assert.deepEqual(op.input.properties.state.enum, VERIFIED_STATES);
  for (const s of VERIFIED_STATES) {
    assert.ok(/https:\/\//.test(STATES[s].source + (STATES[s].notes || []).join(' ')) || s === 'TX', `${s} cites a URL`);
    assert.doesNotThrow(() => isBusinessDay({ date: '2027-01-04', state: s }));
  }
});

test('CA 2027 (CalHR)', () => {
  closed('2027-03-31', 'CA'); // Cesar Chavez Day, Wed
  closed('2027-11-26', 'CA'); // Day after Thanksgiving
  open('2027-02-12', 'CA'); // Lincoln's Birthday: judicial holiday only
  open('2027-09-24', 'CA'); // Native American Day: optional
  assert.equal(isBusinessDay({ date: '2027-09-24', state: 'CA', include_optional: true }).is_business_day, false);
  // Sunday Cesar Chavez Day moves to Monday (2030-03-31 is a Sunday)
  closed('2030-04-01', 'CA');
  assert.deepEqual(stateDays(2027, 'CA'), ['2027-03-31', '2027-11-26']);
});

test('NY 2027 (Dept. of Civil Service calendar)', () => {
  open('2027-02-12', 'NY'); // Lincoln's Birthday: floating holiday, offices open
  open('2027-11-02', 'NY'); // Election Day: floating holiday
  closed('2027-02-12', 'NY', { include_optional: true });
  closed('2027-07-05', 'NY'); // Independence Day observed
  open('2027-11-26', 'NY'); // no day-after-Thanksgiving holiday
  assert.deepEqual(stateDays(2027, 'NY'), []);
});

test('FL 2027 (Fla. Stat. 110.117)', () => {
  closed('2027-11-26', 'FL'); // Friday after Thanksgiving
  closed('2027-11-11', 'FL'); // Veterans Day
  closed('2027-12-24', 'FL'); // Christmas (Sat) observed Fri
  open('2027-11-29', 'FL');
  assert.deepEqual(stateDays(2027, 'FL'), ['2027-11-26']);
});

test('IL 2026-2027 (80 Ill. Adm. Code 303.190; Treasurer/CMS 2026 calendar)', () => {
  closed('2027-02-12', 'IL'); // Lincoln's Birthday, Fri
  closed('2027-11-26', 'IL'); // Day after Thanksgiving
  open('2027-11-02', 'IL'); // odd year: no general election holiday
  closed('2026-11-03', 'IL'); // 2026 general election day
  closed('2026-02-12', 'IL');
  closed('2026-11-27', 'IL');
});

test('PA 2027 (OA Administrative Circular 26-14)', () => {
  closed('2027-11-26', 'PA'); // Day After Thanksgiving
  closed('2027-06-18', 'PA'); // Juneteenth observed Fri
  closed('2027-10-11', 'PA'); // Indigenous Peoples' Day
  closed('2027-12-31', 'PA'); // New Year 2028 observed
  open('2027-06-14', 'PA'); // Flag Day: offices open
  assert.deepEqual(stateDays(2027, 'PA'), ['2027-11-26']);
});

test('OH 2027 (R.C. 124.19)', () => {
  open('2027-11-26', 'OH'); // no day after Thanksgiving
  closed('2027-10-11', 'OH'); // Columbus Day
  closed('2027-06-18', 'OH'); // Juneteenth Sat -> Fri
  open('2027-03-26', 'OH'); // Good Friday not a holiday
  assert.deepEqual(stateDays(2027, 'OH'), []);
});

test('GA 2026-2027 (official state holiday schedule)', () => {
  closed('2027-03-26', 'GA'); // State Holiday (Good Friday 2027)
  closed('2027-11-26', 'GA'); // State Holiday (day after Thanksgiving)
  closed('2027-12-23', 'GA'); // Washington's Birthday observed in December
  closed('2026-04-03', 'GA');
  closed('2026-12-24', 'GA');
  open('2026-12-23', 'GA');
  open('2028-12-21', 'GA'); // December date only known for 2026/2027
  assert.deepEqual(stateDays(2027, 'GA'), ['2027-03-26', '2027-11-26', '2027-12-23']);
  assert.equal(addBusinessDays({ date: '2027-12-22', days: 1, state: 'GA' }).result, '2027-12-27');
});

test('NC 2026-2027 (OSHR holiday schedule)', () => {
  closed('2027-03-26', 'NC'); // Good Friday
  closed('2027-11-26', 'NC'); // Thanksgiving Friday
  closed('2027-12-23', 'NC'); // Christmas
  closed('2027-12-27', 'NC'); // Christmas
  closed('2026-04-03', 'NC');
  closed('2026-12-24', 'NC');
  closed('2026-12-28', 'NC');
  assert.deepEqual(stateDays(2027, 'NC'), ['2027-03-26', '2027-11-26', '2027-12-23', '2027-12-27']);
});

test('MI 2026-2027 (Civil Service Reg. 5.08)', () => {
  // 2026 official list: Nov 3, Nov 27, Dec 24, Dec 31
  closed('2026-11-03', 'MI');
  closed('2026-11-27', 'MI');
  closed('2026-12-24', 'MI');
  closed('2026-12-31', 'MI');
  // 2027: Christmas Eve (Fri) -> Thu Dec 23; NYE (Fri) -> Thu Dec 30
  closed('2027-11-26', 'MI');
  closed('2027-12-23', 'MI');
  closed('2027-12-30', 'MI');
  open('2027-11-02', 'MI'); // odd year
  assert.deepEqual(stateDays(2027, 'MI'), ['2027-11-26', '2027-12-23', '2027-12-30']);
  // Sunday Christmas Eve 2028 -> preceding Friday Dec 22; Sunday NYE 2028 -> Fri Dec 29
  closed('2028-12-22', 'MI');
  closed('2028-12-29', 'MI');
});
