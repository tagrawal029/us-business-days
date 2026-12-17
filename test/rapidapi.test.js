globalThis.__ALLOW_UNVERIFIED_STATES = true;
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest } from '../src/index.js';
const u = 'https://x.test/v1/is-business-day?date=2027-07-05&state=TX';
test('no secret configured: open', async () => {
  const r = await handleRequest(new Request(u), {});
  assert.equal(r.status, 200);
});
test('secret configured: rejects direct calls', async () => {
  const r = await handleRequest(new Request(u), { RAPIDAPI_PROXY_SECRET: 's3' });
  assert.equal(r.status, 401);
});
test('secret configured: accepts RapidAPI calls', async () => {
  const r = await handleRequest(new Request(u, { headers: { 'X-RapidAPI-Proxy-Secret': 's3' } }), { RAPIDAPI_PROXY_SECRET: 's3' });
  assert.equal(r.status, 200);
});
test('secret configured: /mcp rejects direct calls', async () => {
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' });
  const r = await handleRequest(new Request('https://x.test/mcp', { method: 'POST', body }), { RAPIDAPI_PROXY_SECRET: 's3' });
  assert.equal(r.status, 401);
  const ok = await handleRequest(new Request('https://x.test/mcp', { method: 'POST', body, headers: { 'X-RapidAPI-Proxy-Secret': 's3' } }), { RAPIDAPI_PROXY_SECRET: 's3' });
  assert.equal(ok.status, 200);
});
