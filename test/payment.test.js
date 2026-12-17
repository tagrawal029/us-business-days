globalThis.__ALLOW_UNVERIFIED_STATES = true;
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withPayment, b64encodeJson, b64decodeJson, NETWORKS } from '../src/payment.js';
import { handleRequest } from '../src/index.js';

// Test-only placeholder address (not a real wallet).
const PAY_TO = '0x' + '1'.repeat(40);
const ENV = { PAYMENT_MODE: 'x402', PAY_TO, FACILITATOR_URL: 'https://facilitator.example/' };
const URL_ = 'https://w.test/v1/is-business-day?date=2027-07-05';
const PAYMENT = { x402Version: 1, scheme: 'exact', network: 'base', payload: { signature: '0xsig', authorization: { from: '0xabc' } } };

function mockFacilitator({ valid = true, settled = true } = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, body, headers: init.headers });
    if (url.endsWith('/verify')) return Response.json(valid ? { isValid: true, payer: '0xabc' } : { isValid: false, invalidReason: 'insufficient_funds' });
    if (url.endsWith('/settle')) return Response.json(settled ? { success: true, transaction: '0xtx', network: 'base', payer: '0xabc' } : { success: false, errorReason: 'nonce_used' });
    return new Response('no', { status: 404 });
  };
  return { calls, fetchImpl };
}

test('payment off by default: free access', async () => {
  const res = await handleRequest(new Request(URL_), {});
  assert.equal(res.status, 200);
});

test('unpaid call -> 402 with x402 accepts body', async () => {
  const { calls, fetchImpl } = mockFacilitator();
  const res = await handleRequest(new Request(URL_), ENV, { fetchImpl });
  assert.equal(res.status, 402);
  const body = await res.json();
  assert.equal(body.x402Version, 1);
  assert.match(body.error, /X-PAYMENT/);
  const a = body.accepts[0];
  assert.equal(a.scheme, 'exact');
  assert.equal(a.network, 'base');
  assert.equal(a.maxAmountRequired, '2000');
  assert.equal(a.payTo, PAY_TO);
  assert.equal(a.asset, NETWORKS.base.asset);
  assert.equal(a.resource, 'https://w.test/v1/is-business-day');
  assert.equal(calls.length, 0);
});

test('PRICE_ATOMIC override', async () => {
  const res = await handleRequest(new Request(URL_), { ...ENV, PRICE_ATOMIC: '5000' }, mockFacilitator());
  assert.equal((await res.json()).accepts[0].maxAmountRequired, '5000');
});

test('paid call: verify -> serve -> settle, X-PAYMENT-RESPONSE set', async () => {
  const { calls, fetchImpl } = mockFacilitator();
  const req = new Request(URL_, { headers: { 'x-payment': b64encodeJson(PAYMENT) } });
  const res = await handleRequest(req, ENV, { fetchImpl });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).is_business_day, false);
  assert.deepEqual(calls.map((c) => c.url), ['https://facilitator.example/verify', 'https://facilitator.example/settle']);
  assert.deepEqual(calls[0].body.paymentPayload, PAYMENT);
  assert.equal(calls[0].body.paymentRequirements.payTo, PAY_TO);
  const pr = b64decodeJson(res.headers.get('x-payment-response'));
  assert.equal(pr.success, true);
  assert.equal(pr.transaction, '0xtx');
});

test('invalid payment -> 402, handler not run, no settle', async () => {
  const { calls, fetchImpl } = mockFacilitator({ valid: false });
  let ran = false;
  const res = await withPayment(new Request(URL_, { headers: { 'x-payment': b64encodeJson(PAYMENT) } }), ENV, async () => { ran = true; return Response.json({}); }, { fetchImpl });
  assert.equal(res.status, 402);
  assert.match((await res.json()).error, /insufficient_funds/);
  assert.equal(ran, false);
  assert.equal(calls.length, 1);
});

test('settlement failure -> 402', async () => {
  const res = await handleRequest(new Request(URL_, { headers: { 'x-payment': b64encodeJson(PAYMENT) } }), ENV, mockFacilitator({ settled: false }));
  assert.equal(res.status, 402);
  assert.match((await res.json()).error, /nonce_used/);
});

test('failed request (400) is not settled', async () => {
  const { calls, fetchImpl } = mockFacilitator();
  const req = new Request('https://w.test/v1/is-business-day?date=bad', { headers: { 'x-payment': b64encodeJson(PAYMENT) } });
  const res = await handleRequest(req, ENV, { fetchImpl });
  assert.equal(res.status, 400);
  assert.deepEqual(calls.map((c) => c.url.split('/').pop()), ['verify']);
});

test('garbage X-PAYMENT header -> 402', async () => {
  const res = await handleRequest(new Request(URL_, { headers: { 'x-payment': '%%%' } }), ENV, mockFacilitator());
  assert.equal(res.status, 402);
});

test('misconfigured x402 mode -> 503, never served free', async () => {
  const res = await handleRequest(new Request(URL_), { PAYMENT_MODE: 'x402' }, mockFacilitator());
  assert.equal(res.status, 503);
  const body = await res.json();
  assert.ok(body.problems.some((p) => p.includes('PAY_TO')));
});

test('MCP: tools/list free, tools/call gated', async () => {
  const mk = (body, headers = {}) => new Request('https://w.test/mcp', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  let res = await handleRequest(mk({ jsonrpc: '2.0', id: 1, method: 'tools/list' }), ENV, mockFacilitator());
  assert.equal(res.status, 200);
  const call = { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'next_business_day', arguments: { date: '2027-12-23' } } };
  res = await handleRequest(mk(call), ENV, mockFacilitator());
  assert.equal(res.status, 402);
  assert.equal((await res.json()).accepts[0].resource, 'https://w.test/mcp');
  res = await handleRequest(mk(call, { 'x-payment': b64encodeJson(PAYMENT) }), ENV, mockFacilitator());
  assert.equal(res.status, 200);
  assert.equal((await res.json()).result.structuredContent.result, '2027-12-27');
});
