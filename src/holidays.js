// Holiday rules: U.S. federal holidays (5 U.S.C. 6103) plus state legal
// holidays for all 50 states and DC. Sources and confidence notes for each
// state are in holidays.md. State rules reflect current law (as understood
// in Dec 2026) and are applied to every year; historical changes to state
// holiday lists are not modelled.

import { ymd, dow, nthWeekday, easterSunday, toISO, yearOf, MIN_YEAR, MAX_YEAR } from './dates.js';

const SUN = 0, MON = 1, TUE = 2, THU = 4, FRI = 5, SAT = 6;

// ---- rule constructors -------------------------------------------------
const fixed = (month, day) => ({ kind: 'fixed', month, day });
const nth = (month, weekday, n) => ({ kind: 'nth', month, weekday, n });
const easter = (offset) => ({ kind: 'easter', offset });
const DAY_AFTER_THANKSGIVING = { kind: 'dayAfterThanksgiving' };
const ELECTION_DAY = { kind: 'electionDay' }; // Tuesday after the first Monday in November
const MAY_PRIMARY = { kind: 'mayPrimary' }; // Tuesday after the first Monday in May

function ruleDate(rule, y) {
  switch (rule.kind) {
    case 'fixed': return ymd(y, rule.month, rule.day);
    case 'nth': return nthWeekday(y, rule.month, rule.weekday, rule.n);
    case 'easter': return easterSunday(y) + rule.offset;
    case 'dayAfterThanksgiving': return nthWeekday(y, 11, THU, 4) + 1;
    case 'electionDay': return nthWeekday(y, 11, MON, 1) + 1;
    case 'mayPrimary': return nthWeekday(y, 5, MON, 1) + 1;
    default: throw new Error('unknown rule ' + rule.kind);
  }
}

// ---- weekend observance -----------------------------------------------
// 'federal': Saturday -> preceding Friday, Sunday -> following Monday (5 U.S.C. 6103(b), EO 11582)
// 'bank':    Sunday -> Monday, Saturday -> not observed (Federal Reserve Banks)
// 'sunday':  Sunday -> Monday only
// 'none':    never moved
// 'eve':     Fri -> Thu, Sat -> Fri, Sun -> preceding Fri (Michigan Christmas Eve / New Year's Eve)
function observe(day, shift) {
  const w = dow(day);
  if (shift === 'eve') {
    // Michigan Christmas Eve / New Year's Eve (Civil Service Reg. 5.08): Fri -> Thu,
    // Sat -> Fri, Sun -> preceding Fri (the next day is itself an observed holiday).
    if (w === FRI) return day - 1;
    if (w === SAT) return day - 1;
    if (w === SUN) return day - 2;
    return day;
  }
  if (w === SAT) return shift === 'federal' ? day - 1 : null;
  if (w === SUN) return shift === 'none' ? null : day + 1;
  return day;
}

// ---- federal -----------------------------------------------------------
const FEDERAL = [
  { id: 'new_years_day', name: "New Year's Day", rule: fixed(1, 1) },
  { id: 'mlk_day', name: 'Birthday of Martin Luther King, Jr.', rule: nth(1, MON, 3), from: 1986 },
  { id: 'washingtons_birthday', name: "Washington's Birthday (Presidents' Day)", rule: nth(2, MON, 3) },
  { id: 'memorial_day', name: 'Memorial Day', rule: nth(5, MON, -1) },
  { id: 'juneteenth', name: 'Juneteenth National Independence Day', rule: fixed(6, 19), from: 2021 },
  { id: 'independence_day', name: 'Independence Day', rule: fixed(7, 4) },
  { id: 'labor_day', name: 'Labor Day', rule: nth(9, MON, 1) },
  { id: 'columbus_day', name: 'Columbus Day', rule: nth(10, MON, 2) },
  { id: 'veterans_day', name: 'Veterans Day', rule: fixed(11, 11), from: 1978 },
  { id: 'veterans_day', name: 'Veterans Day', rule: nth(10, MON, 4), from: 1971, to: 1977 },
  { id: 'thanksgiving', name: 'Thanksgiving Day', rule: nth(11, THU, 4) },
  { id: 'christmas', name: 'Christmas Day', rule: fixed(12, 25) },
];

export const FEDERAL_SOURCE = '5 U.S.C. 6103; weekend rule per 5 U.S.C. 6103(b) and Executive Order 11582 (OPM)';

// ---- states ------------------------------------------------------------
// Each state lists only holidays IN ADDITION to the federal list (federal
// holidays are always treated as non-business days). Fields:
//   counted: true  -> treated as a non-business day in that state
//   counted: false -> listed for information (optional, partial-staffing,
//                     county-only, or uncertain); counted only with include_optional=true
//   shift: weekend observance rule (default 'federal')
//   years: 'even' -> only in even-numbered years
//   confidence: 'high' | 'medium' | 'low'
const h = (name, rule, opts = {}) => ({ name, rule, counted: true, shift: 'federal', confidence: 'high', ...opts });
const GOOD_FRIDAY = easter(-2);

export const STATES = {
  AL: { name: 'Alabama', source: 'Ala. Code § 1-3-8', holidays: [
    h('Confederate Memorial Day', nth(4, MON, 4)),
    h("Jefferson Davis' Birthday", nth(6, MON, 1)),
  ], notes: ['Robert E. Lee Day is combined with MLK Day; Thomas Jefferson\'s birthday with Washington\'s Birthday (same dates as federal).', 'Mardi Gras is a holiday only in Baldwin and Mobile counties (not computed).'] },
  AK: { name: 'Alaska', source: 'AS 44.12.010', holidays: [
    h("Seward's Day", nth(3, MON, -1)),
    h('Alaska Day', fixed(10, 18)),
  ] },
  AZ: { name: 'Arizona', source: 'A.R.S. § 1-301', holidays: [], notes: ['No state holidays beyond the federal list.'] },
  AR: { name: 'Arkansas', source: 'Ark. Code Ann. § 1-5-101', holidays: [
    h('Christmas Eve', fixed(12, 24), { shift: 'none', confidence: 'medium', note: 'Weekend Christmas Eve is typically moved by governor proclamation; not computed.' }),
  ], notes: ["Daisy Gatson Bates Day is combined with Washington's Birthday (same date)."] },
  CA: { name: 'California', source: 'Cal. Gov. Code §§ 19853, 19853.2, 19854 (state-employee holidays, cited by CalHR); Cal. Gov. Code § 6700; Cal. Code Civ. Proc. § 135. Schedule: CalHR State Holidays, https://www.calhr.ca.gov/about-calhr/divisions-programs/personnel-management/leave-benefits/state-holidays/ (2026 list checked Dec 2026)', holidays: [
    h('Cesar Chavez Day', fixed(3, 31), { shift: 'sunday', note: 'CalHR: a holiday on Sunday is observed the following Monday; a Saturday holiday is not moved (employees get holiday credit).' }),
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
    h("Lincoln's Birthday", fixed(2, 12), { counted: false, confidence: 'medium', note: 'Judicial holiday (Code Civ. Proc. § 135, courts closed); not on the CalHR state-employee holiday list, so state offices are open.' }),
    h('Native American Day', nth(9, FRI, 4), { counted: false, shift: 'none', note: 'CalHR: optional day employees may elect in place of a personal holiday; state offices open.' }),
    h('Juneteenth (optional)', fixed(6, 19), { counted: false, shift: 'none', note: 'CalHR: optional day employees may elect in place of a personal holiday; state offices open. Still a federal holiday here.' }),
  ], notes: ['Verified Dec 2026 against the CalHR State Holidays page (2026 list) and the Government Code sections it cites.', 'Federal holidays California state offices do NOT close for: Columbus Day; Juneteenth (optional only). They are still treated as non-business days here because they are federal holidays.', 'California state offices observe a Sunday holiday on Monday but do not move a Saturday holiday to Friday (employees receive holiday credit), except Veterans Day (Nov 11 on Saturday -> Friday). Federal holidays still use the federal observed date here (e.g. Christmas 2027 is counted on Fri Dec 24, 2027).'] },
  CO: { name: 'Colorado', source: 'C.R.S. § 24-11-101', holidays: [
    h('Frances Xavier Cabrini Day', nth(10, MON, 1), { confidence: 'medium', note: 'Replaced Columbus Day as a state holiday in 2020.' }),
    h('Cesar Chavez Day', fixed(3, 31), { counted: false, confidence: 'medium', note: 'Commemorative/optional; state offices generally open.' }),
  ] },
  CT: { name: 'Connecticut', source: 'Conn. Gen. Stat. § 1-4', holidays: [
    h("Lincoln's Birthday", fixed(2, 12)),
    h('Good Friday', GOOD_FRIDAY),
  ] },
  DE: { name: 'Delaware', source: '1 Del. C. § 501', holidays: [
    h('Good Friday', GOOD_FRIDAY),
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
    h('General Election Day', ELECTION_DAY, { years: 'even', confidence: 'medium' }),
  ], notes: ['Return Day (Sussex County, afternoon after general election) is not computed.'] },
  DC: { name: 'District of Columbia', source: 'D.C. Code § 1-612.02; 5 U.S.C. 6103(c)', holidays: [
    h('DC Emancipation Day', fixed(4, 16)),
    h('Inauguration Day', fixed(1, 20), { shift: 'sunday', inauguration: true, note: 'Every fourth year (1969, ..., 2029); Sunday moves to Monday per 5 U.S.C. 6103(c).' }),
  ] },
  FL: { name: 'Florida', source: 'Fla. Stat. § 110.117(1), https://m.flsenate.gov/Statutes/110.117 (paid holidays for all state branches and agencies; checked Dec 2026)', holidays: [
    h('Friday after Thanksgiving', DAY_AFTER_THANKSGIVING),
  ], notes: ['Verified Dec 2026 against Fla. Stat. § 110.117(1), which itself fixes the state-employee holiday schedule (New Year\'s, MLK, Memorial, Independence, Labor, Veterans, Thanksgiving, Friday after Thanksgiving, Christmas). The DMS holidays page (https://www.dms.myflorida.com/workforce_operations/human_resource_management/for_state_hr_practitioners/attendance_and_leave/holidays) did not render its content when checked.', 'Weekend rule (§ 110.117(1)): Saturday -> preceding Friday, Sunday -> following Monday.', "Federal holidays Florida state offices do NOT close for: Washington's Birthday (Presidents' Day), Juneteenth, Columbus Day. They are still treated as non-business days here because they are federal holidays.", 'Each employee also gets one personal holiday a year (§ 110.117(2)); not a closure, not computed.'] },
  GA: { name: 'Georgia', source: 'O.C.G.A. § 1-4-1 (governor designates observed state holidays annually). Schedule: State of Georgia Holiday Schedule 2026-2027, https://team.georgia.gov/all-articles/state-georgia-holiday-schedule; https://georgia.gov/georgia-state-holidays-2026 (checked Dec 2026)', holidays: [
    h('State Holiday (day after Thanksgiving)', DAY_AFTER_THANKSGIVING),
    h('State Holiday (spring; Good Friday in 2026 and 2027)', GOOD_FRIDAY, { confidence: 'medium', note: 'Set each year by governor proclamation. It was Good Friday in 2026 (Apr 3) and 2027 (Mar 26) per the official schedule; other years may differ.' }),
    h("Washington's Birthday (observed in December)", fixed(12, 24), { from: 2026, to: 2026, shift: 'none', note: 'Official 2026 schedule: Thu Dec 24, 2026.' }),
    h("Washington's Birthday (observed in December)", fixed(12, 23), { from: 2027, to: 2027, shift: 'none', note: 'Official 2027 schedule: Thu Dec 23, 2027.' }),
  ], notes: ['Verified Dec 2026 against the official 2026 and 2027 state holiday schedules.', "Georgia state offices observe Washington's Birthday in late December (the date is set by annual proclamation; computed only for 2026 and 2027). State offices are open on the February federal date, but it is still treated as a non-business day here because it is a federal holiday.", 'The spring "State Holiday" is computed as Good Friday (matches 2026 and 2027); years outside 2026-2027 are unverified.', 'Weekend rule (from the schedules): Saturday -> Friday, Sunday -> Monday (e.g. July 3, 2026; July 5, 2027).'] },
  HI: { name: 'Hawaii', source: 'HRS § 8-1', holidays: [
    h('Prince Jonah Kuhio Kalanianaole Day', fixed(3, 26)),
    h('Good Friday', GOOD_FRIDAY),
    h('King Kamehameha I Day', fixed(6, 11)),
    h('Statehood Day', nth(8, FRI, 3)),
    h('General Election Day', ELECTION_DAY, { years: 'even' }),
  ] },
  ID: { name: 'Idaho', source: 'Idaho Code § 73-108', holidays: [], notes: ['Idaho Human Rights Day coincides with MLK Day.'] },
  IL: { name: 'Illinois', source: '80 Ill. Adm. Code 303.190 (Authorized Holidays), https://www.ilga.gov/ftp/JCAR/AdminCode/080/080003030B01900R.html; 5 ILCS 490. Schedule: Illinois State Treasurer 2026 state holiday calendar (follows the CMS schedule), https://illinoistreasurer.gov/?p=210 (checked Dec 2026)', holidays: [
    h("Lincoln's Birthday", fixed(2, 12)),
    h('General Election Day', ELECTION_DAY, { years: 'even', note: '80 Ill. Adm. Code 303.190: general election day on which Members of the House of Representatives are elected (even years).' }),
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING, { confidence: 'medium', note: 'Not in 80 Ill. Adm. Code 303.190; on the 2026 state office schedule (Thanksgiving Thursday and Friday, Nov 26-27, 2026).' }),
  ], notes: ['Verified Dec 2026 against 80 Ill. Adm. Code 303.190 and the 2026 state holiday calendar published by the Illinois State Treasurer (which follows the CMS schedule). No official 2027 list was found; 2027 dates are computed from the same rules.', 'Illinois state offices observe all eleven federal holidays.', 'Weekend rule: Saturday -> Friday, Sunday -> Monday (e.g. Independence Day observed Fri July 3, 2026).'] },
  IN: { name: 'Indiana', source: 'Ind. Code § 1-1-9-1', holidays: [
    h('Good Friday', GOOD_FRIDAY),
    h("Lincoln's Birthday (observed day after Thanksgiving)", DAY_AFTER_THANKSGIVING),
    h('Primary Election Day', MAY_PRIMARY, { years: 'even', confidence: 'medium' }),
    h('General Election Day', ELECTION_DAY, { years: 'even', confidence: 'medium' }),
  ] },
  IA: { name: 'Iowa', source: 'Iowa Code § 1C.2', holidays: [
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
  ] },
  KS: { name: 'Kansas', source: 'K.S.A. 35-107', holidays: [], notes: ['No additional state holidays computed; the governor sometimes grants extra days (e.g. Christmas Eve) by proclamation. Low confidence.'] },
  KY: { name: 'Kentucky', source: 'KRS 18A.190; KRS 2.110', holidays: [
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
    h('Christmas Eve', fixed(12, 24), { shift: 'none', confidence: 'medium' }),
    h("New Year's Eve", fixed(12, 31), { shift: 'none', confidence: 'medium' }),
    h('Good Friday (half day)', GOOD_FRIDAY, { counted: false, note: 'Half-day holiday for state employees.' }),
  ] },
  LA: { name: 'Louisiana', source: 'La. R.S. 1:55', holidays: [
    h('Mardi Gras', easter(-47), { confidence: 'medium', note: 'Statewide for state offices per La. R.S. 1:55; parish observance varies.' }),
    h('Good Friday', GOOD_FRIDAY),
  ] },
  ME: { name: 'Maine', source: '4 M.R.S. § 1051', holidays: [
    h("Patriots' Day", nth(4, MON, 3)),
  ] },
  MD: { name: 'Maryland', source: 'Md. Code, Gen. Prov. § 1-111; State Pers. & Pens. § 9-201', holidays: [
    h('American Indian Heritage Day (day after Thanksgiving)', DAY_AFTER_THANKSGIVING),
    h('General Election Day', ELECTION_DAY, { years: 'even', confidence: 'medium' }),
  ] },
  MA: { name: 'Massachusetts', source: 'M.G.L. c. 4, § 7', holidays: [
    h("Patriots' Day", nth(4, MON, 3)),
    h('Evacuation Day (Suffolk County only)', fixed(3, 17), { counted: false, note: 'Suffolk County only.' }),
    h('Bunker Hill Day (Suffolk County only)', fixed(6, 17), { counted: false, note: 'Suffolk County only.' }),
  ] },
  MI: { name: 'Michigan', source: 'Michigan Civil Service Commission Regulation 5.08 (SPDOC 26-07, eff. June 12, 2026), https://www.michigan.gov/-/media/Project/Websites/mdcs/REGS/Reg508.pdf; MCL 435.101. Schedule: https://www.michigan.gov/som/government/state-holidays (checked Dec 2026)', holidays: [
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
    h('Christmas Eve', fixed(12, 24), { shift: 'eve', note: 'Reg. 5.08: on Friday observed Thursday; on Saturday observed Friday; on Sunday observed the preceding Friday.' }),
    h("New Year's Eve", fixed(12, 31), { shift: 'eve', note: 'Reg. 5.08: on Friday observed Thursday; on Saturday observed Friday; on Sunday observed the preceding Friday.' }),
    h('General Election Day', ELECTION_DAY, { years: 'even', note: 'Reg. 5.08: general election day in even-numbered years.' }),
  ], notes: ['Verified Dec 2026 against Civil Service Regulation 5.08 and the State of Michigan 2026 holiday list.', 'Federal holidays Michigan state offices do NOT close for: Columbus Day. It is still treated as a non-business day here because it is a federal holiday.', 'Weekend rule (Reg. 5.08 § 3.B.2): Saturday -> Friday, Sunday -> Monday; Christmas Eve / New Year\'s Eve: Friday -> Thursday, Sunday -> preceding Friday. The Civil Service director may set alternate days for the two Eves before the fiscal year; such changes are not computed.'] },
  MN: { name: 'Minnesota', source: 'Minn. Stat. § 645.44, subd. 5', holidays: [
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING, { confidence: 'medium', note: 'State-employee holiday by contract; not in § 645.44.' }),
  ] },
  MS: { name: 'Mississippi', source: 'Miss. Code Ann. § 3-3-7', holidays: [
    h('Confederate Memorial Day', nth(4, MON, -1)),
  ], notes: ["Robert E. Lee's birthday is combined with MLK Day."] },
  MO: { name: 'Missouri', source: 'RSMo § 9.010', holidays: [
    h("Lincoln's Birthday", fixed(2, 12)),
    h('Truman Day', fixed(5, 8)),
  ] },
  MT: { name: 'Montana', source: 'MCA § 1-1-216', holidays: [
    h('General Election Day', ELECTION_DAY, { years: 'even' }),
  ] },
  NE: { name: 'Nebraska', source: 'Neb. Rev. Stat. § 25-2221', holidays: [
    h('Arbor Day', nth(4, FRI, -1)),
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
  ] },
  NV: { name: 'Nevada', source: 'NRS 236.015', holidays: [
    h('Nevada Day', nth(10, FRI, -1)),
    h('Family Day (day after Thanksgiving)', DAY_AFTER_THANKSGIVING),
  ] },
  NH: { name: 'New Hampshire', source: 'RSA 288:1', holidays: [
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
  ], notes: ['Civil Rights Day coincides with MLK Day.'] },
  NJ: { name: 'New Jersey', source: 'N.J.S.A. 36:1-1', holidays: [
    h("Lincoln's Birthday", fixed(2, 12)),
    h('Good Friday', GOOD_FRIDAY),
    h('General Election Day', ELECTION_DAY),
  ] },
  NM: { name: 'New Mexico', source: 'NMSA 1978 § 12-5-2; State Personnel Office schedule', holidays: [
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING, { confidence: 'medium', note: "State employees observe Presidents' Day on this date." }),
  ] },
  NY: { name: 'New York', source: 'N.Y. Gen. Constr. Law § 24; NYS Attendance Rules. Schedule: NYS Department of Civil Service, 2027 Calendar of Legal Holidays for State Employees, https://www.cs.ny.gov/attendance_leave/2027_legal_holidays.cfm (checked Dec 2026)', holidays: [
    h("Lincoln's Birthday", fixed(2, 12), { counted: false, shift: 'sunday', note: 'Public holiday under Gen. Constr. Law § 24, but for state employees a floating holiday (2027: designated floating holiday for certain bargaining units); state offices open. Counted only with include_optional=true.' }),
    h('General Election Day', ELECTION_DAY, { counted: false, note: 'Public holiday under Gen. Constr. Law § 24, but for state employees a floating holiday (not yet designated for 2027); state offices open. Counted only with include_optional=true.' }),
  ], notes: ['Verified Dec 2026 against the Department of Civil Service 2027 calendar: state offices close only on the eleven federal holidays; Lincoln\'s Birthday and Election Day are floating holidays.', 'Under Gen. Constr. Law § 25-a a deadline falling on a public holiday (including Lincoln\'s Birthday and Election Day) may be extended to the next business day; use include_optional=true for that kind of deadline math.', 'Weekend rule (Attendance Rules): a Sunday holiday is observed Monday; a Saturday holiday is a "pass day" and is not moved (2027: Juneteenth Sat June 19 and Christmas Sat Dec 25 have no weekday closure). Federal holidays still use the federal observed date here (Fri June 18 and Fri Dec 24, 2027).'] },
  NC: { name: 'North Carolina', source: 'N.C.G.S. § 103-4; State Human Resources Commission Holidays Policy. Schedule: NC Office of State Human Resources holiday schedule, https://www.oshr.nc.gov/holsched.htm (2026 and 2027; checked Dec 2026)', holidays: [
    h('Good Friday', GOOD_FRIDAY),
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
    h('Christmas (additional day)', fixed(12, 24), { from: 2026, to: 2026, shift: 'none', note: 'OSHR 2026: Christmas Dec 24, 25 and 28.' }),
    h('Christmas (additional day)', fixed(12, 28), { from: 2026, to: 2026, shift: 'none', note: 'OSHR 2026: Christmas Dec 24, 25 and 28.' }),
    h('Christmas (additional day)', fixed(12, 23), { from: 2027, to: 2027, shift: 'none', note: 'OSHR 2027: Christmas Dec 23, 24 and 27.' }),
    h('Christmas (additional day)', fixed(12, 27), { from: 2027, to: 2027, shift: 'none', note: 'OSHR 2027: Christmas Dec 23, 24 and 27.' }),
  ], notes: ['Verified Dec 2026 against the OSHR 2026 and 2027 holiday schedules.', 'State employees get three Christmas days; the dates are set each year and are computed only for 2026 and 2027.', "Federal holidays North Carolina state offices do NOT close for: Washington's Birthday (Presidents' Day), Juneteenth, Columbus Day. They are still treated as non-business days here because they are federal holidays.", 'Weekend rule (from the schedules): Saturday -> Friday, Sunday -> Monday (Independence Day Fri July 3, 2026; Mon July 5, 2027).'] },
  ND: { name: 'North Dakota', source: 'N.D.C.C. § 1-03-01', holidays: [
    h('Good Friday', GOOD_FRIDAY),
  ] },
  OH: { name: 'Ohio', source: 'Ohio Rev. Code §§ 124.19(A), 1.14, 124.18(B), https://codes.ohio.gov/ohio-revised-code/section-124.19; Ohio LSC brief on state holidays, https://www.lsc.ohio.gov/assets/organizations/legislative-service-commission/files/state-holidays.pdf (checked Dec 2026)', holidays: [], notes: ['Verified Dec 2026: R.C. 124.19(A) lists exactly the eleven federal holidays (plus days proclaimed by the governor or president); there is no day-after-Thanksgiving holiday.', 'Weekend rule (R.C. 1.14, 124.18(B), per LSC): Saturday -> Friday, Sunday -> Monday.', 'No official DAS 2027 calendar was checked; the statute fixes the list.'] },
  OK: { name: 'Oklahoma', source: '25 O.S. § 82.1', holidays: [
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
    h('Day after Christmas', fixed(12, 26), { shift: 'none', confidence: 'medium' }),
  ] },
  OR: { name: 'Oregon', source: 'ORS 187.010', holidays: [], notes: ['No state holidays beyond the federal list.'] },
  PA: { name: 'Pennsylvania', source: '44 P.S. § 11; Administrative Code of 1929 §§ 221, 709(e.1). Schedule: Office of Administration Administrative Circular 26-14 (2027 holidays), https://www.pa.gov/content/dam/copapwp-pagov/en/oa/documents/policies/ac/26-14.pdf (checked Dec 2026)', holidays: [
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
    h('Flag Day', fixed(6, 14), { counted: false, note: 'Legal holiday; not on the Commonwealth closure schedule, offices open.' }),
  ], notes: ['Verified Dec 2026 against Administrative Circular 26-14 (2027 schedule: all federal holidays plus Day After Thanksgiving Nov 26, 2027; Columbus Day listed as Indigenous Peoples\' Day).', 'Weekend rule (from the 2027 schedule): Saturday -> Friday (Juneteenth June 18, Christmas Dec 24, New Year 2028 on Dec 31, 2027), Sunday -> Monday (Independence Day July 5).'] },
  RI: { name: 'Rhode Island', source: 'R.I. Gen. Laws § 25-1-1', holidays: [
    h('Victory Day', nth(8, MON, 2)),
  ] },
  SC: { name: 'South Carolina', source: 'S.C. Code § 53-5-10', holidays: [
    h('Confederate Memorial Day', fixed(5, 10)),
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
    h('Christmas Eve', fixed(12, 24), { shift: 'none', confidence: 'medium' }),
    h('Day after Christmas', fixed(12, 26), { shift: 'none', confidence: 'medium' }),
  ] },
  SD: { name: 'South Dakota', source: 'SDCL § 1-5-1', holidays: [], notes: ["Native Americans' Day coincides with Columbus Day."] },
  TN: { name: 'Tennessee', source: 'Tenn. Code Ann. § 15-1-101', holidays: [
    h('Good Friday', GOOD_FRIDAY),
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
    h('Christmas Eve', fixed(12, 24), { shift: 'none', confidence: 'medium' }),
  ] },
  TX: { name: 'Texas', source: 'Tex. Gov\'t Code §§ 662.003, 662.004', holidays: [
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING, { shift: 'none' }),
    h('Christmas Eve', fixed(12, 24), { shift: 'none' }),
    h('Day after Christmas', fixed(12, 26), { shift: 'none' }),
    h('Confederate Heroes Day', fixed(1, 19), { counted: false, shift: 'none', note: 'State holiday with skeleton-crew staffing; offices open.' }),
    h('Texas Independence Day', fixed(3, 2), { counted: false, shift: 'none', note: 'State holiday with skeleton-crew staffing; offices open.' }),
    h('Cesar Chavez Day', fixed(3, 31), { counted: false, shift: 'none', confidence: 'medium', note: 'Optional holiday under Tex. Gov\'t Code ch. 662 (section not verified); not shown on the SAO FY2027 schedule.' }),
    h('Good Friday', GOOD_FRIDAY, { counted: false, note: 'Optional holiday.' }),
    h('San Jacinto Day', fixed(4, 21), { counted: false, shift: 'none', note: 'State holiday with skeleton-crew staffing; offices open.' }),
    h('Lyndon Baines Johnson Day', fixed(8, 27), { counted: false, shift: 'none', note: 'State holiday with skeleton-crew staffing; offices open.' }),
  ], notes: ['Texas state offices do not move holidays that fall on a Saturday or Sunday (e.g. the SAO FY2027 schedule lists Dec 26 2026 and July 4 2027 with no substitute day). Federal holidays still use the federal observed date here, because federal offices, courts and banks close then.', 'Columbus Day is not a Texas state holiday, but it is still treated as a non-business day here because it is a federal holiday.', 'Optional holidays Rosh Hashanah and Yom Kippur (Hebrew calendar) are not computed.'] },
  UT: { name: 'Utah', source: 'Utah Code § 63G-1-301', holidays: [
    h('Pioneer Day', fixed(7, 24)),
  ] },
  VT: { name: 'Vermont', source: '1 V.S.A. § 371', holidays: [
    h('Town Meeting Day', nth(3, TUE, 1)),
    h('Bennington Battle Day', fixed(8, 16)),
  ] },
  VA: { name: 'Virginia', source: 'Va. Code § 2.2-3300', holidays: [
    h('Election Day', ELECTION_DAY, { confidence: 'medium', note: 'Added in 2020 (replaced Lee-Jackson Day).' }),
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
  ] },
  WA: { name: 'Washington', source: 'RCW 1.16.050', holidays: [
    h('Native American Heritage Day (day after Thanksgiving)', DAY_AFTER_THANKSGIVING),
  ] },
  WV: { name: 'West Virginia', source: 'W. Va. Code § 2-2-1', holidays: [
    h('West Virginia Day', fixed(6, 20)),
    h('Day after Thanksgiving', DAY_AFTER_THANKSGIVING),
    h('General Election Day', ELECTION_DAY, { years: 'even', confidence: 'medium' }),
    h('Christmas Eve (half day)', fixed(12, 24), { counted: false, shift: 'none', note: 'Half day.' }),
    h("New Year's Eve (half day)", fixed(12, 31), { counted: false, shift: 'none', note: 'Half day.' }),
  ] },
  WI: { name: 'Wisconsin', source: 'Wis. Stat. § 230.35(4)', holidays: [
    h('Christmas Eve', fixed(12, 24), { shift: 'none', confidence: 'medium' }),
    h("New Year's Eve", fixed(12, 31), { shift: 'none', confidence: 'medium' }),
  ], notes: ['Wisconsin state employees do not get several federal holidays off, but federal holidays are still treated as non-business days here.'] },
  WY: { name: 'Wyoming', source: 'Wyo. Stat. § 8-4-101', holidays: [], notes: ['No state holidays beyond the federal list.'] },
};

export const STATE_CODES = Object.keys(STATES);
// States whose holiday rules were checked against an official source. Others are
// rejected in production until verified (tests set globalThis.__ALLOW_UNVERIFIED_STATES).
export const VERIFIED_STATES = ['TX', 'CA', 'NY', 'FL', 'IL', 'PA', 'OH', 'GA', 'NC', 'MI'];

export function normalizeState(state) {
  if (state === undefined || state === null || state === '') return null;
  const s = String(state).trim().toUpperCase();
  if (!STATES[s]) throw new RangeError(`Unknown state "${state}". Use a two-letter USPS code (50 states + DC).`);
  if (!VERIFIED_STATES.includes(s) && !globalThis.__ALLOW_UNVERIFIED_STATES)
    throw new RangeError(`State "${s}" is not supported yet (verified: ${VERIFIED_STATES.join(', ')}). Omit state for federal holidays only.`);
  return s;
}

export function normalizeCalendar(calendar) {
  if (calendar === undefined || calendar === null || calendar === '') return 'federal';
  const c = String(calendar).trim().toLowerCase();
  if (c !== 'federal' && c !== 'bank') throw new RangeError('calendar must be "federal" or "bank"');
  return c;
}

function appliesInYear(def, y) {
  if (def.from && y < def.from) return false;
  if (def.to && y > def.to) return false;
  if (def.years === 'even' && y % 2 !== 0) return false;
  if (def.inauguration && (y < 1969 || (y - 1965) % 4 !== 0)) return false;
  return true;
}

// Holidays whose *nominal* date falls in year y.
function holidaysForNominalYear(y, state, calendar) {
  const out = [];
  const fedShift = calendar === 'bank' ? 'bank' : 'federal';
  for (const def of FEDERAL) {
    if (!appliesInYear(def, y)) continue;
    const day = ruleDate(def.rule, y);
    out.push({
      day, observedDay: observe(day, fedShift), name: def.name, id: def.id,
      level: 'federal', counted: true, confidence: 'high',
    });
  }
  if (state) {
    for (const def of STATES[state].holidays) {
      if (!appliesInYear(def, y)) continue;
      const day = ruleDate(def.rule, y);
      const shift = calendar === 'bank' && def.shift === 'federal' ? 'bank' : def.shift;
      out.push({
        day, observedDay: observe(day, shift), name: def.name,
        level: 'state', counted: def.counted, confidence: def.confidence, note: def.note,
      });
    }
  }
  return out;
}

const cache = new Map();

// All holidays relevant to calendar year y: nominal date in y, or observed date in y
// (e.g. New Year's Day 2028 falls on Saturday and is observed Friday 2027-12-31).
export function holidaysForYear(y, state = null, calendar = 'federal') {
  const key = `${y}|${state || ''}|${calendar}`;
  if (cache.has(key)) return cache.get(key);
  const list = [];
  for (const yy of [y - 1, y, y + 1]) {
    if (yy < MIN_YEAR - 1 || yy > MAX_YEAR + 1) continue;
    for (const hol of holidaysForNominalYear(yy, state, calendar)) {
      const inYear = yearOf(hol.day) === y || (hol.observedDay !== null && yearOf(hol.observedDay) === y);
      if (inYear) list.push(hol);
    }
  }
  list.sort((a, b) => (a.day - b.day) || (a.level === 'federal' ? -1 : 1));
  if (cache.size > 2000) cache.clear();
  cache.set(key, list);
  return list;
}

// Set of epoch days that are non-business holidays (observed dates) in year y.
export function closedDaysForYear(y, state = null, calendar = 'federal', includeOptional = false) {
  const key = `closed|${y}|${state || ''}|${calendar}|${includeOptional ? 1 : 0}`;
  if (cache.has(key)) return cache.get(key);
  const map = new Map();
  for (const hol of holidaysForYear(y, state, calendar)) {
    if (!hol.counted && !includeOptional) continue;
    if (hol.observedDay === null || yearOf(hol.observedDay) !== y) continue;
    if (!map.has(hol.observedDay)) map.set(hol.observedDay, []);
    map.get(hol.observedDay).push(hol.name);
  }
  cache.set(key, map);
  return map;
}

export function formatHoliday(hol) {
  const o = {
    date: toISO(hol.day),
    observed: hol.observedDay === null ? null : toISO(hol.observedDay),
    name: hol.name,
    level: hol.level,
    non_business_day: hol.counted,
    confidence: hol.confidence,
  };
  if (hol.observedDay === null) o.note_observed = 'Falls on a weekend and is not moved to a weekday under this calendar.';
  if (hol.note) o.note = hol.note;
  return o;
}
