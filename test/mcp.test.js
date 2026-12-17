globalThis.__ALLOW_UNVERIFIED_STATES = true;
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleMessage, handleMcpBody, SUPPORTED_PROTOCOL_VERSIONS } from '../src/mcp.js';
import { handleRequest } from '../src/index.js';

const rpc = (id, method, params) => ({ jsonrpc: '2.0', id, method, params });

test('initialize negotiates protocol version', () => {
  const r = handleMessage(rpc(1, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } }));
  assert.equal(r.id, 1);
  assert.equal(r.result.protocolVersion, '2025-06-18');
  assert.ok(r.result.capabilities.tools);
  assert.equal(r.result.serverInfo.name, 'us-business-days');
  const r2 = handleMessage(rpc(2, 'initialize', { protocolVersion: '1999-01-01' }));
  assert.equal(r2.result.protocolVersion, SUPPORTED_PROTOCOL_VERSIONS[0]);
});

test('notifications get no response (202)', () => {
  assert.equal(handleMessage({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  assert.deepEqual(handleMcpBody({ jsonrpc: '2.0', method: 'notifications/initialized' }), { status: 202, body: null });
});

test('tools/list exposes all eleven tools with schemas', () => {
  const r = handleMessage(rpc(3, 'tools/list', {}));
  const names = r.result.tools.map((t) => t.name).sort();
  assert.deepEqual(names, ['add_business_days', 'business_days_between', 'is_business_day', 'is_trading_day', 'list_holidays', 'market_holidays', 'market_hours', 'next_business_day', 'next_trading_day', 'settlement_date', 'trading_days_between']);
  for (const t of r.result.tools) assert.equal(t.inputSchema.type, 'object');
});

test('tools/call returns text + structuredContent', () => {
  const r = handleMessage(rpc(4, 'tools/call', { name: 'add_business_days', arguments: { date: '2027-01-15', days: 10, state: 'TX' } }));
  assert.equal(r.result.isError, false);
  assert.equal(r.result.structuredContent.result, '2027-02-01');
  assert.equal(JSON.parse(r.result.content[0].text).result, '2027-02-01');
});

test('tools/call with bad input -> isError result, unknown tool -> -32602', () => {
  const bad = handleMessage(rpc(5, 'tools/call', { name: 'is_business_day', arguments: { date: 'tomorrow' } }));
  assert.equal(bad.result.isError, true);
  assert.match(bad.result.content[0].text, /YYYY-MM-DD/);
  const unk = handleMessage(rpc(6, 'tools/call', { name: 'nope', arguments: {} }));
  assert.equal(unk.error.code, -32602);
});

test('unknown method and invalid request', () => {
  assert.equal(handleMessage(rpc(7, 'resources/list', {})).error.code, -32601);
  assert.equal(handleMessage({ id: 8, method: 'ping' }).error.code, -32600);
  assert.deepEqual(handleMessage(rpc(9, 'ping')).result, {});
});

test('HTTP: POST /mcp end to end, parse error, GET 405', async () => {
  const post = (body) => handleRequest(new Request('https://w.test/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body }));
  let res = await post(JSON.stringify(rpc(1, 'tools/call', { name: 'is_business_day', arguments: { date: '2026-12-25' } })));
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.result.structuredContent.is_business_day, false);
  res = await post('{not json');
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, -32700);
  res = await post(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }));
  assert.equal(res.status, 202);
  res = await handleRequest(new Request('https://w.test/mcp'));
  assert.equal(res.status, 405);
});

test('HTTP: REST errors, root and openapi', async () => {
  let res = await handleRequest(new Request('https://w.test/v1/is-business-day?date=2027-13-01'));
  assert.equal(res.status, 400);
  res = await handleRequest(new Request('https://w.test/nope'));
  assert.equal(res.status, 404);
  res = await handleRequest(new Request('https://w.test/'));
  assert.match(await res.text(), /Business Day/);
  res = await handleRequest(new Request('https://w.test/openapi.json'));
  const spec = await res.json();
  assert.equal(spec.openapi, '3.1.0');
  assert.ok(spec.paths['/v1/add-business-days'].get.parameters.some((p) => p.name === 'days' && p.required));
  assert.equal(spec.servers[0].url, 'https://w.test');
});
