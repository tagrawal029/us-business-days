// US Business Day & Deadline Calculator - Cloudflare Worker entry point.
// MIT License. See LICENSE.

import { BY_PATH } from './tools.js';
import { handleMcpBody, isBillableMcp } from './mcp.js';
import { withPayment } from './payment.js';
import { openapi } from './openapi.js';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, x-payment, mcp-session-id, mcp-protocol-version, authorization',
  'access-control-expose-headers': 'x-payment-response',
};

const DESCRIPTION = `US Business Day & Deadline Calculator

Deterministic business-day math for AI agents and scripts.
Federal holidays (5 U.S.C. 6103, Saturday->Friday / Sunday->Monday observed rule)
plus state holidays for TX, CA, NY, FL, IL, PA, OH, GA, NC, MI (more states once verified).

REST (GET, JSON):
  /v1/holidays?year=2027&state=TX
  /v1/add-business-days?date=2027-01-15&days=10&state=TX   (negative days allowed)
  /v1/business-days-between?start=2027-01-01&end=2027-02-01&state=TX
  /v1/is-business-day?date=2027-07-05&state=TX
  /v1/next-business-day?date=2027-12-23
Optional on all: state=XX, calendar=federal|bank, include_optional=true

US stock market (NYSE) calendar + settlement:
  /v1/market/is-trading-day?date=2027-11-26
  /v1/market/hours?date=2027-11-26
  /v1/market/next-trading-day?date=2027-12-23
  /v1/market/trading-days-between?start=2027-01-01&end=2027-02-01
  /v1/market/settlement-date?trade_date=2027-12-23   (T+1 default)
  /v1/market/holidays?year=2027

MCP (JSON-RPC 2.0, Streamable HTTP): POST /mcp
OpenAPI: /openapi.json

Results are informational, not legal advice. Court, agency and contract
deadlines can follow their own rules; check the governing rule.
MIT licensed.
`;

function json(status, body, extra = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...CORS, ...extra },
  });
}

function withCors(res) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) if (!headers.has(k)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}

function runOperation(op, input) {
  try {
    return json(200, op.fn(input));
  } catch (e) {
    if (e instanceof RangeError) return json(400, { error: e.message });
    throw e;
  }
}

export async function handleRequest(request, env = {}, options = {}) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

  const viaRapid = !env.RAPIDAPI_PROXY_SECRET || request.headers.get('x-rapidapi-proxy-secret') === env.RAPIDAPI_PROXY_SECRET;

  if (path === '/mcp') {
    if (!viaRapid) {
      return json(401, { jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Subscribe on RapidAPI to use this server (search "US Business Days and Holidays").' } });
    }
    if (request.method !== 'POST') {
      return json(405, { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Method not allowed: POST only (this server does not offer an SSE stream).' } }, { allow: 'POST, OPTIONS' });
    }
    let parsed;
    try {
      parsed = JSON.parse(await request.text());
    } catch {
      return json(400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
    }
    const serve = async () => {
      const { status, body } = handleMcpBody(parsed);
      if (body === null) return new Response(null, { status: 202, headers: CORS });
      return json(status, body);
    };
    if (!isBillableMcp(parsed)) return serve();
    return withCors(await withPayment(request, env, serve, { description: 'MCP tools/call: US business-day calculation', fetchImpl: options.fetchImpl }));
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json(405, { error: 'Method not allowed' }, { allow: 'GET, HEAD, OPTIONS' });
  }

  if (path === '/') {
    return new Response(DESCRIPTION, { headers: { 'content-type': 'text/plain; charset=utf-8', ...CORS } });
  }
  if (path === '/openapi.json') return json(200, openapi(url.origin));
  if (path === '/health') return json(200, { ok: true });

  const op = BY_PATH[path];
  if (!op) return json(404, { error: 'Not found. See / or /openapi.json' });

  // Paid access via RapidAPI: once RAPIDAPI_PROXY_SECRET is set, REST calls must come through RapidAPI.
  if (!viaRapid) {
    return json(401, { error: 'Subscribe on RapidAPI to use this endpoint (search "US Business Days and Holidays").' });
  }

  const input = Object.fromEntries(url.searchParams.entries());
  return withCors(await withPayment(request, env, async () => runOperation(op, input), { description: op.description, fetchImpl: options.fetchImpl }));
}

export default {
  async fetch(request, env) {
    try {
      return await handleRequest(request, env);
    } catch (e) {
      return json(500, { error: 'Internal error' });
    }
  },
};
