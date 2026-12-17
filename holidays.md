# Holiday rules and sources

This file documents every holiday rule the Worker uses. The state tables are generated from `src/holidays.js`. If you change the data, regenerate them.

## How to read this

- **Federal holidays always count.** A date is a non-business day in every state if it is an observed federal holiday. The state lists below therefore show only holidays **in addition to** the federal list. Some states (for example Texas, which does not observe Columbus Day) keep state offices open on certain federal holidays. This service still treats those days as non-business days, because federal courts, federal agencies and most banks are closed.
- **Counted as non-business day.** `yes` means the date is excluded from business-day math when `state=XX` is passed. `no (optional)` means the holiday is listed for information only: it is optional, partial-staffing, county-only, or too uncertain to count. Pass `include_optional=true` to count these too.
- **Weekend rules.**
  - `federal`: Saturday moves to the preceding Friday, Sunday to the following Monday.
  - `sunday`: Sunday moves to Monday; Saturday does not move.
  - `none`: never moved. If the holiday falls on a weekend it simply has no weekday effect.
  - With `calendar=bank`, holidays that use the `federal` rule switch to the Federal Reserve rule: Sunday moves to Monday and Saturday is not observed.
- **Confidence.** `high` means the author is confident of the rule and statute. `medium` / `low` mean the rule comes from memory of state-employee schedules or recent statutory changes and **has not been checked against the current statute**. Treat those rows as unverified.
- **Verification status.** This build was written without fetching most state statutes live. The one item checked live was the Texas State Auditor's Office FY2027 schedule (https://hr.sao.texas.gov/Documents/Holidays/Holidays2027.pdf). It confirmed the Texas classifications (all agencies closed / skeleton crew / optional) and confirmed that Texas does not substitute a weekday when a state holiday falls on a weekend. In Dec 2026 CA, NY, FL, IL, PA, OH, GA, NC and MI were also checked against official sources; their entries in src/holidays.js (source and notes fields) are authoritative and supersede the tables below for those states. Every other citation is a statute reference given from knowledge. Check them before you rely on them commercially.
- **History is not modelled for states.** State rules reflect current law and are applied to every year from 1971 to 2100. Federal rules are year-aware: MLK Day from 1986, Juneteenth from 2021, and Veterans Day on the fourth Monday of October for 1971-1977.

## Federal (5 U.S.C. 6103)

| Holiday | Rule |
|---|---|
| New Year's Day | Jan 1 |
| Birthday of Martin Luther King, Jr. | third Monday in Jan (from 1986) |
| Washington's Birthday | third Monday in Feb |
| Memorial Day | last Monday in May |
| Juneteenth National Independence Day | Jun 19 (from 2021) |
| Independence Day | Jul 4 |
| Labor Day | first Monday in Sep |
| Columbus Day | second Monday in Oct |
| Veterans Day | Nov 11 (fourth Monday in Oct, 1971-1977) |
| Thanksgiving Day | fourth Thursday in Nov |
| Christmas Day | Dec 25 |

Observed dates: a holiday on Saturday is observed on Friday and a holiday on Sunday is observed on Monday (5 U.S.C. 6103(b) and Executive Order 11582; see OPM's federal holidays page, https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/). When Jan 1 falls on a Saturday it is observed on Friday Dec 31 of the previous year. That happens in 2027, for New Year's Day 2028.

Bank calendar (`calendar=bank`): Federal Reserve Banks observe the same eleven holidays. A holiday on Sunday is observed Monday. A holiday on Saturday is not observed, so the bank is open the Friday before.

Inauguration Day (Jan 20 every fourth year, moved to Jan 21 when Jan 20 is a Sunday; 5 U.S.C. 6103(c)) applies only to federal employees in the DC area. It is listed under DC only.

Hebrew-calendar optional holidays (for example Rosh Hashanah and Yom Kippur in Texas) and holidays set each year by proclamation are **not computed**.

## States
### AL - Alabama

Source: Ala. Code § 1-3-8

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Confederate Memorial Day | fourth Monday in Apr | yes | federal | high |  |
| Jefferson Davis' Birthday | first Monday in Jun | yes | federal | high |  |

- Robert E. Lee Day is combined with MLK Day; Thomas Jefferson's birthday with Washington's Birthday (same dates as federal).
- Mardi Gras is a holiday only in Baldwin and Mobile counties (not computed).

### AK - Alaska

Source: AS 44.12.010

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Seward's Day | last Monday in Mar | yes | federal | high |  |
| Alaska Day | Oct 18 | yes | federal | high |  |

### AZ - Arizona

Source: A.R.S. § 1-301

No holidays beyond the federal list.

- No state holidays beyond the federal list.

### AR - Arkansas

Source: Ark. Code Ann. § 1-5-101

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Christmas Eve | Dec 24 | yes | none | medium (verify) | Weekend Christmas Eve is typically moved by governor proclamation; not computed. |

- Daisy Gatson Bates Day is combined with Washington's Birthday (same date).

### CA - California

Source: Cal. Gov. Code § 6700; Cal. Code Civ. Proc. § 135 (judicial holidays)

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Lincoln's Birthday | Feb 12 | yes | federal | medium (verify) | Judicial holiday (courts closed); not a paid holiday for state employees since 2009. |
| Cesar Chavez Day | Mar 31 | yes | federal | high |  |
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | high |  |
| Native American Day | fourth Friday in Sep | no (optional) | federal | low (verify) | Listed in Gov. Code § 6700 / judicial holiday status uncertain. |

### CO - Colorado

Source: C.R.S. § 24-11-101

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Frances Xavier Cabrini Day | first Monday in Oct | yes | federal | medium (verify) | Replaced Columbus Day as a state holiday in 2020. |
| Cesar Chavez Day | Mar 31 | no (optional) | federal | medium (verify) | Commemorative/optional; state offices generally open. |

### CT - Connecticut

Source: Conn. Gen. Stat. § 1-4

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Lincoln's Birthday | Feb 12 | yes | federal | high |  |
| Good Friday | Easter - 2 days (Good Friday) | yes | federal | high |  |

### DE - Delaware

Source: 1 Del. C. § 501

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Good Friday | Easter - 2 days (Good Friday) | yes | federal | high |  |
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | high |  |
| General Election Day | Tuesday after first Monday in Nov (even years) | yes | federal | medium (verify) |  |

- Return Day (Sussex County, afternoon after general election) is not computed.

### DC - District of Columbia

Source: D.C. Code § 1-612.02; 5 U.S.C. 6103(c)

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| DC Emancipation Day | Apr 16 | yes | federal | high |  |
| Inauguration Day | Jan 20 (every 4th year, 2029...) | yes | sunday | high | Every fourth year (1969, ..., 2029); Sunday moves to Monday per 5 U.S.C. 6103(c). |

### FL - Florida

Source: Fla. Stat. § 110.117

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | high |  |

### GA - Georgia

Source: O.C.G.A. § 1-4-1 (holidays set by governor proclamation)

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| State Holiday (day after Thanksgiving) | Friday after Thanksgiving | yes | federal | medium (verify) |  |

- Georgia also observes an April "State Holiday" and moves Washington's Birthday to late December by annual proclamation; those dates vary and are NOT computed.

### HI - Hawaii

Source: HRS § 8-1

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Prince Jonah Kuhio Kalanianaole Day | Mar 26 | yes | federal | high |  |
| Good Friday | Easter - 2 days (Good Friday) | yes | federal | high |  |
| King Kamehameha I Day | Jun 11 | yes | federal | high |  |
| Statehood Day | third Friday in Aug | yes | federal | high |  |
| General Election Day | Tuesday after first Monday in Nov (even years) | yes | federal | high |  |

### ID - Idaho

Source: Idaho Code § 73-108

No holidays beyond the federal list.

- Idaho Human Rights Day coincides with MLK Day.

### IL - Illinois

Source: 5 ILCS 490

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Lincoln's Birthday | Feb 12 | yes | federal | high |  |
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | medium (verify) |  |
| General Election Day | Tuesday after first Monday in Nov (even years) | no (optional) | federal | low (verify) | State-office holiday status of election day has changed by statute; verify. |

### IN - Indiana

Source: Ind. Code § 1-1-9-1

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Good Friday | Easter - 2 days (Good Friday) | yes | federal | high |  |
| Lincoln's Birthday (observed day after Thanksgiving) | Friday after Thanksgiving | yes | federal | high |  |
| Primary Election Day | Tuesday after first Monday in May (even years) | yes | federal | medium (verify) |  |
| General Election Day | Tuesday after first Monday in Nov (even years) | yes | federal | medium (verify) |  |

### IA - Iowa

Source: Iowa Code § 1C.2

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | high |  |

### KS - Kansas

Source: K.S.A. 35-107

No holidays beyond the federal list.

- No additional state holidays computed; the governor sometimes grants extra days (e.g. Christmas Eve) by proclamation. Low confidence.

### KY - Kentucky

Source: KRS 18A.190; KRS 2.110

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | high |  |
| Christmas Eve | Dec 24 | yes | none | medium (verify) |  |
| New Year's Eve | Dec 31 | yes | none | medium (verify) |  |
| Good Friday (half day) | Easter - 2 days (Good Friday) | no (optional) | federal | high | Half-day holiday for state employees. |

### LA - Louisiana

Source: La. R.S. 1:55

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Mardi Gras | Easter -47 days | yes | federal | medium (verify) | Statewide for state offices per La. R.S. 1:55; parish observance varies. |
| Good Friday | Easter - 2 days (Good Friday) | yes | federal | high |  |

### ME - Maine

Source: 4 M.R.S. § 1051

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Patriots' Day | third Monday in Apr | yes | federal | high |  |

### MD - Maryland

Source: Md. Code, Gen. Prov. § 1-111; State Pers. & Pens. § 9-201

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| American Indian Heritage Day (day after Thanksgiving) | Friday after Thanksgiving | yes | federal | high |  |
| General Election Day | Tuesday after first Monday in Nov (even years) | yes | federal | medium (verify) |  |

### MA - Massachusetts

Source: M.G.L. c. 4, § 7

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Patriots' Day | third Monday in Apr | yes | federal | high |  |
| Evacuation Day (Suffolk County only) | Mar 17 | no (optional) | federal | high | Suffolk County only. |
| Bunker Hill Day (Suffolk County only) | Jun 17 | no (optional) | federal | high | Suffolk County only. |

### MI - Michigan

Source: MCL 435.101; Michigan Civil Service Commission state-employee schedule

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | medium (verify) |  |
| Christmas Eve | Dec 24 | yes | none | medium (verify) |  |
| New Year's Eve | Dec 31 | yes | none | medium (verify) |  |

### MN - Minnesota

Source: Minn. Stat. § 645.44, subd. 5

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | medium (verify) | State-employee holiday by contract; not in § 645.44. |

### MS - Mississippi

Source: Miss. Code Ann. § 3-3-7

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Confederate Memorial Day | last Monday in Apr | yes | federal | high |  |

- Robert E. Lee's birthday is combined with MLK Day.

### MO - Missouri

Source: RSMo § 9.010

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Lincoln's Birthday | Feb 12 | yes | federal | high |  |
| Truman Day | May 8 | yes | federal | high |  |

### MT - Montana

Source: MCA § 1-1-216

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| General Election Day | Tuesday after first Monday in Nov (even years) | yes | federal | high |  |

### NE - Nebraska

Source: Neb. Rev. Stat. § 25-2221

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Arbor Day | last Friday in Apr | yes | federal | high |  |
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | high |  |

### NV - Nevada

Source: NRS 236.015

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Nevada Day | last Friday in Oct | yes | federal | high |  |
| Family Day (day after Thanksgiving) | Friday after Thanksgiving | yes | federal | high |  |

### NH - New Hampshire

Source: RSA 288:1

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | high |  |

- Civil Rights Day coincides with MLK Day.

### NJ - New Jersey

Source: N.J.S.A. 36:1-1

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Lincoln's Birthday | Feb 12 | yes | federal | high |  |
| Good Friday | Easter - 2 days (Good Friday) | yes | federal | high |  |
| General Election Day | Tuesday after first Monday in Nov | yes | federal | high |  |

### NM - New Mexico

Source: NMSA 1978 § 12-5-2; State Personnel Office schedule

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | medium (verify) | State employees observe Presidents' Day on this date. |

### NY - New York

Source: N.Y. Gen. Constr. Law § 24

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Lincoln's Birthday | Feb 12 | yes | federal | high |  |
| General Election Day | Tuesday after first Monday in Nov | yes | federal | medium (verify) | Public holiday under § 24; many state offices and banks remain open. |

### NC - North Carolina

Source: N.C.G.S. § 103-4; NC Office of State Human Resources schedule

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Good Friday | Easter - 2 days (Good Friday) | yes | federal | high |  |
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | high |  |

- State employees get a third Christmas day (Dec 24 or Dec 26) set annually; not computed.

### ND - North Dakota

Source: N.D.C.C. § 1-03-01

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Good Friday | Easter - 2 days (Good Friday) | yes | federal | high |  |

### OH - Ohio

Source: Ohio Rev. Code § 1.14

No holidays beyond the federal list.

- No state holidays beyond the federal list.

### OK - Oklahoma

Source: 25 O.S. § 82.1

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | high |  |
| Day after Christmas | Dec 26 | yes | none | medium (verify) |  |

### OR - Oregon

Source: ORS 187.010

No holidays beyond the federal list.

- No state holidays beyond the federal list.

### PA - Pennsylvania

Source: 44 P.S. § 11; Commonwealth employee holiday schedule

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | medium (verify) |  |
| Flag Day | Jun 14 | no (optional) | federal | high | Legal holiday; state offices open. |

### RI - Rhode Island

Source: R.I. Gen. Laws § 25-1-1

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Victory Day | second Monday in Aug | yes | federal | high |  |

### SC - South Carolina

Source: S.C. Code § 53-5-10

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Confederate Memorial Day | May 10 | yes | federal | high |  |
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | high |  |
| Christmas Eve | Dec 24 | yes | none | medium (verify) |  |
| Day after Christmas | Dec 26 | yes | none | medium (verify) |  |

### SD - South Dakota

Source: SDCL § 1-5-1

No holidays beyond the federal list.

- Native Americans' Day coincides with Columbus Day.

### TN - Tennessee

Source: Tenn. Code Ann. § 15-1-101

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Good Friday | Easter - 2 days (Good Friday) | yes | federal | high |  |
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | high |  |
| Christmas Eve | Dec 24 | yes | none | medium (verify) |  |

### TX - Texas

Source: Tex. Gov't Code §§ 662.003, 662.004

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Day after Thanksgiving | Friday after Thanksgiving | yes | none | high |  |
| Christmas Eve | Dec 24 | yes | none | high |  |
| Day after Christmas | Dec 26 | yes | none | high |  |
| Confederate Heroes Day | Jan 19 | no (optional) | none | high | State holiday with skeleton-crew staffing; offices open. |
| Texas Independence Day | Mar 2 | no (optional) | none | high | State holiday with skeleton-crew staffing; offices open. |
| Cesar Chavez Day | Mar 31 | no (optional) | none | medium (verify) | Optional holiday under Tex. Gov't Code ch. 662 (section not verified); not shown on the SAO FY2027 schedule. |
| Good Friday | Easter - 2 days (Good Friday) | no (optional) | federal | high | Optional holiday. |
| San Jacinto Day | Apr 21 | no (optional) | none | high | State holiday with skeleton-crew staffing; offices open. |
| Lyndon Baines Johnson Day | Aug 27 | no (optional) | none | high | State holiday with skeleton-crew staffing; offices open. |

- Texas state offices do not move holidays that fall on a Saturday or Sunday (e.g. the SAO FY2027 schedule lists Dec 26 2026 and July 4 2027 with no substitute day). Federal holidays still use the federal observed date here, because federal offices, courts and banks close then.
- Columbus Day is not a Texas state holiday, but it is still treated as a non-business day here because it is a federal holiday.
- Optional holidays Rosh Hashanah and Yom Kippur (Hebrew calendar) are not computed.

### UT - Utah

Source: Utah Code § 63G-1-301

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Pioneer Day | Jul 24 | yes | federal | high |  |

### VT - Vermont

Source: 1 V.S.A. § 371

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Town Meeting Day | first Tuesday in Mar | yes | federal | high |  |
| Bennington Battle Day | Aug 16 | yes | federal | high |  |

### VA - Virginia

Source: Va. Code § 2.2-3300

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Election Day | Tuesday after first Monday in Nov | yes | federal | medium (verify) | Added in 2020 (replaced Lee-Jackson Day). |
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | high |  |

### WA - Washington

Source: RCW 1.16.050

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Native American Heritage Day (day after Thanksgiving) | Friday after Thanksgiving | yes | federal | high |  |

### WV - West Virginia

Source: W. Va. Code § 2-2-1

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| West Virginia Day | Jun 20 | yes | federal | high |  |
| Day after Thanksgiving | Friday after Thanksgiving | yes | federal | high |  |
| General Election Day | Tuesday after first Monday in Nov (even years) | yes | federal | medium (verify) |  |
| Christmas Eve (half day) | Dec 24 | no (optional) | none | high | Half day. |
| New Year's Eve (half day) | Dec 31 | no (optional) | none | high | Half day. |

### WI - Wisconsin

Source: Wis. Stat. § 230.35(4)

| Holiday | Rule | Counted as non-business day | Weekend rule | Confidence | Notes |
|---|---|---|---|---|---|
| Christmas Eve | Dec 24 | yes | none | medium (verify) |  |
| New Year's Eve | Dec 31 | yes | none | medium (verify) |  |

- Wisconsin state employees do not get several federal holidays off, but federal holidays are still treated as non-business days here.

### WY - Wyoming

Source: Wyo. Stat. § 8-4-101

No holidays beyond the federal list.

- No state holidays beyond the federal list.

