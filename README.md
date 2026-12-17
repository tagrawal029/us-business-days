# US Business Day & Deadline Calculator

A Cloudflare Worker that does U.S. business-day math for AI agents and scripts. It serves plain REST plus an MCP endpoint and needs no dependencies, storage or outbound calls. An x402 pay-per-call gate is included and is off by default. MIT licensed.

It covers:
- Federal holidays under 5 U.S.C. 6103, with observed dates (Saturday moves to Friday, Sunday to Monday, including Jan 1 observed on Dec 31 of the prior year).
- An optional Federal Reserve "bank" calendar, where Saturday holidays are not observed.
- State legal holidays for all 50 states and DC. These are computed by rule: fixed dates, nth weekday, Easter-based (Good Friday, Mardi Gras), day after Thanksgiving, and election days. Sources and confidence for each state are in [holidays.md](holidays.md).

## Use the hosted API

The easiest way to use it is the hosted version on RapidAPI, with a free plan of 500 requests a month:
**https://rapidapi.com/tagrawal029/api/us-business-days-and-holidays**

It covers federal holidays, 10 verified states (TX, CA, NY, FL, IL, PA, OH, GA, NC, MI), the Federal Reserve bank calendar, and NYSE trading days, hours and T+1 settlement dates. For bulk CSV jobs there is also an Apify Actor: https://apify.com/tanush_agr/us-business-days-calculator

The hosted Worker sets `RAPIDAPI_PROXY_SECRET`, so it only answers calls that come through RapidAPI. If you deploy your own copy and leave that variable unset, every endpoint is open.

## Endpoints

All endpoints take `GET` and return JSON. The optional parameters on every endpoint are `state=XX` (USPS code), `calendar=federal|bank` and `include_optional=true|false`.

| Endpoint | Example |
|---|---|
| `/v1/holidays` | `/v1/holidays?year=2027&state=TX` |
| `/v1/add-business-days` | `/v1/add-business-days?date=2027-01-15&days=10&state=TX` (`days` may be negative, up to ±5000) |
| `/v1/business-days-between` | `/v1/business-days-between?start=2027-01-01&end=2027-02-01&state=TX` |
| `/v1/is-business-day` | `/v1/is-business-day?date=2027-07-05&state=TX` |
| `/v1/next-business-day` | `/v1/next-business-day?date=2027-12-23` (`direction=previous` also works) |
| `POST /mcp` | MCP (JSON-RPC 2.0, Streamable HTTP, JSON responses) |
| `/` | Plain-text description |
| `/openapi.json` | OpenAPI 3.1 |

How dates are counted:
- `add-business-days` does not count the start date. `days=0` returns the start date unchanged, even when that date is a weekend.
- `business-days-between` counts the days after `start` up to and including `end`. It is negative when `end` is earlier. It also returns `business_days_inclusive`.
- `next-business-day` returns the first business day strictly after the given date, or strictly before it with `direction=previous`.
- A **business day** is Monday to Friday, excluding observed federal holidays and, when a state is given, that state's holidays marked "counted" in holidays.md.

### MCP

The MCP endpoint is `POST /mcp`. It supports `initialize` (versions 2025-11-25, 2025-06-18, 2025-03-26 and 2024-11-05), `notifications/initialized`, `ping`, `tools/list` and `tools/call`. The tools are `list_holidays`, `add_business_days`, `business_days_between`, `is_business_day` and `next_business_day`. Results come back as both a JSON text block and `structuredContent`.

The server is stateless. It issues no `Mcp-Session-Id` and has no SSE stream, so `GET /mcp` returns 405.

```bash
curl -s https://YOUR-WORKER.workers.dev/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"add_business_days","arguments":{"date":"2027-01-15","days":10,"state":"TX"}}}'
```

## Payment (optional x402)

The code lives in `src/payment.js` and is configured with environment variables:

| Var | Default | Meaning |
|---|---|---|
| `PAYMENT_MODE` | `off` | `off` (free) or `x402` |
| `PAY_TO` | (none) | Your own USDC receiving address on Base. **Required** in x402 mode. No address ships with this repo. |
| `PRICE_ATOMIC` | `2000` | Price in USDC atomic units (6 decimals); 2000 = $0.002 |
| `FACILITATOR_URL` | (none) | Base URL of an x402 facilitator that exposes `POST /verify` and `POST /settle` |
| `FACILITATOR_AUTH` | (none) | Optional. Sent verbatim as the `Authorization` header to the facilitator |
| `X402_NETWORK` | `base` | `base` or `base-sepolia` (for testing) |

How a paid call works when `PAYMENT_MODE=x402`:
1. A call to `/v1/*`, or an MCP `tools/call`, that has no `X-PAYMENT` header gets HTTP 402 with `{x402Version:1, error, accepts:[{scheme:"exact", network:"base", maxAmountRequired, resource, payTo, asset:<USDC on Base>, ...}]}`.
2. When the header is present, the Worker sends the decoded payload to `FACILITATOR_URL/verify`.
3. If the payment is valid, the Worker serves the request and then calls `/settle`.
4. The settlement result goes back in the `X-PAYMENT-RESPONSE` header (base64 JSON).

Some calls are never charged:
- Calls that fail with status 400 or higher are not settled.
- `/`, `/openapi.json`, `/health`, and the MCP methods `initialize` and `tools/list` are always free.

If x402 mode is on but misconfigured, the Worker returns 503. It never silently serves for free.

The USDC contract addresses in `src/payment.js` are Circle's published ones: Base `0x8335...2913` and Base Sepolia `0x036C...CF7e`. Check them against Circle's docs before you go live.

## Develop and test

```bash
node --test test/*.test.js        # 34 tests, Node 18+ (uses global Request/Response)
npx esbuild src/index.js --bundle --minify --format=esm --target=es2022 --outfile=dist/worker.min.js
```

## Deploy (Cloudflare dashboard, no CLI)

Dashboard labels change over time, so the names below may differ slightly.

1. Sign in to the Cloudflare dashboard and go to **Workers & Pages**, then **Create**, then **Create Worker** (start from "Hello World"). Name it, for example `us-business-days`, and click **Deploy**.
2. Click **Edit code**, delete the template code, and paste in the whole of `dist/worker.min.js`. It is an ES-module Worker with `export default { fetch }`. Click **Deploy**.
3. Open `https://<name>.<your-subdomain>.workers.dev/` to check it is running, then `/v1/is-business-day?date=2027-07-05`.
4. Optional, to turn on payments: go to **Settings**, then **Variables and Secrets**, and add `PAYMENT_MODE=x402`, `PAY_TO=<your address>`, `FACILITATOR_URL=<facilitator>` and, if you want, `PRICE_ATOMIC`. Then redeploy.
   - Test on `X402_NETWORK=base-sepolia` with a testnet facilitator first.

The CLI alternative is `npx wrangler deploy`, which uses `wrangler.toml`.

## Honest limits

- **Not legal advice.** Court rules (FRCP 6, state rules of civil procedure), agency rules and contracts define "business day" and "legal holiday" in their own ways. This service uses a single definition: weekdays minus observed federal holidays, plus the state holidays marked "counted". It cannot tell you whether a specific court was closed for weather or by order.
- **State data is unverified.** Most state rules were written from knowledge, not checked live against current statutes. The exceptions are the states the API accepts: TX (SAO FY2027 schedule) and CA, NY, FL, IL, PA, OH, GA, NC, MI (checked Dec 2026 against each state's statute or rule and official state-employee holiday schedule; sources are in the `source` and `notes` fields in src/holidays.js). Rows marked medium or low confidence in holidays.md are the most likely to be wrong. State history is not modelled: current rules are applied to past years.
- **Some holidays are not computed:**
  - Holidays set each year by proclamation (Georgia's April holiday and moved Washington's Birthday, North Carolina's third Christmas day, ad hoc Christmas Eve closures).
  - Hebrew-calendar optional holidays.
  - County-only holidays. These are listed but not counted.
  - One-off federal closures by executive order, such as a national day of mourning.
- **Not a bank settlement calendar.** `calendar=bank` follows the Federal Reserve's observed-holiday rule but does not model Fedwire or ACH cutoffs.
- **Supported range.** Years 1971-2100. `days` is limited to ±5000.
- **CPU time.** The worst case is a cold `business-days-between` call spanning 1971-2100 with a state. It takes about 8 ms in Node on the build machine, close to the free plan's 10 ms CPU limit. Typical calls take well under 1 ms.
- **Payments:**
  - x402 support follows protocol v1 (`X-PAYMENT` / `X-PAYMENT-RESPONSE` headers). It was tested only against a mocked facilitator, never on a real network.
  - Facilitators that need per-request signed auth (for example Coinbase CDP's JWT) will need extra code. The static `FACILITATOR_AUTH` header will not be enough.
  - MCP calls are gated at the HTTP level. Generic MCP clients do not know how to pay a 402, so in practice paid MCP access needs an x402-aware client or a marketplace that handles billing for you.
- **Demand is small.** Agent payments in late 2026 are a very small market. Treat revenue as an experiment, not a forecast.
