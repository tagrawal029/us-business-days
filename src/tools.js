// Single registry of operations, shared by the REST routes, the MCP tools and the OpenAPI document.

import { addBusinessDays, businessDaysBetween, isBusinessDay, nextBusinessDay, listHolidays, MAX_ABS_DAYS } from './business.js';
import { STATE_CODES, VERIFIED_STATES } from './holidays.js';
import { marketTools } from './market.js';

const DATE = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'Date in YYYY-MM-DD' };
const STATE = { type: 'string', enum: VERIFIED_STATES, description: 'Optional two-letter USPS code. Supported (verified against official state sources): TX, CA, NY, FL, IL, PA, OH, GA, NC, MI. Adds the days that state\'s offices close in addition to the federal holidays.' };
const CALENDAR = { type: 'string', enum: ['federal', 'bank'], default: 'federal', description: 'federal = OPM weekend rule (Sat->Fri, Sun->Mon). bank = Federal Reserve rule (Sun->Mon, Saturday holidays not observed).' };
const INCLUDE_OPTIONAL = { type: 'boolean', default: false, description: 'Also treat optional, partial-staffing and county-only state holidays as non-business days.' };
const common = { state: STATE, calendar: CALENDAR, include_optional: INCLUDE_OPTIONAL };

export const OPERATIONS = [
  {
    name: 'list_holidays', path: '/v1/holidays', fn: listHolidays,
    description: 'List U.S. federal holidays (5 U.S.C. 6103, with observed dates) and, optionally, a state\'s legal holidays for a year.',
    input: { type: 'object', properties: { year: { type: 'integer', minimum: 1971, maximum: 2100 }, ...common }, required: ['year'] },
  },
  {
    name: 'add_business_days', path: '/v1/add-business-days', fn: addBusinessDays,
    description: 'Add (or subtract, with a negative number) U.S. business days to a date, skipping weekends and federal/state holidays. The start date is not counted.',
    input: { type: 'object', properties: { date: DATE, days: { type: 'integer', minimum: -MAX_ABS_DAYS, maximum: MAX_ABS_DAYS }, ...common }, required: ['date', 'days'] },
  },
  {
    name: 'business_days_between', path: '/v1/business-days-between', fn: businessDaysBetween,
    description: 'Count U.S. business days between two dates (start excluded, end included; negative if end is before start).',
    input: { type: 'object', properties: { start: DATE, end: DATE, ...common }, required: ['start', 'end'] },
  },
  {
    name: 'is_business_day', path: '/v1/is-business-day', fn: isBusinessDay,
    description: 'Check whether a date is a U.S. business day, and why not (weekend or which holiday).',
    input: { type: 'object', properties: { date: DATE, ...common }, required: ['date'] },
  },
  {
    name: 'next_business_day', path: '/v1/next-business-day', fn: nextBusinessDay,
    description: 'Find the next (or previous) U.S. business day strictly after (or before) a date.',
    input: { type: 'object', properties: { date: DATE, direction: { type: 'string', enum: ['next', 'previous'], default: 'next' }, ...common }, required: ['date'] },
  },
  ...marketTools,
];

export const BY_PATH = Object.fromEntries(OPERATIONS.map((o) => [o.path, o]));
export const BY_NAME = Object.fromEntries(OPERATIONS.map((o) => [o.name, o]));
