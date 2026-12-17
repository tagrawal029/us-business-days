// Minimal MCP server over Streamable HTTP (JSON responses only, no SSE).
// Implements: initialize, notifications/initialized, ping, tools/list, tools/call.

import { OPERATIONS, BY_NAME } from './tools.js';

export const SUPPORTED_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
export const SERVER_INFO = { name: 'us-business-days', title: 'US Business Day & Deadline Calculator', version: '1.0.0' };

const err = (id, code, message, data) => ({ jsonrpc: '2.0', id: id ?? null, error: data === undefined ? { code, message } : { code, message, data } });
const ok = (id, result) => ({ jsonrpc: '2.0', id, result });

export function listTools() {
  return OPERATIONS.map((o) => ({ name: o.name, description: o.description, inputSchema: o.input }));
}

export function callTool(name, args) {
  const op = BY_NAME[name];
  if (!op) return null;
  try {
    const result = op.fn(args || {});
    return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result, isError: false };
  } catch (e) {
    if (e instanceof RangeError) {
      return { content: [{ type: 'text', text: `Invalid input: ${e.message}` }], isError: true };
    }
    throw e;
  }
}

// Handle one JSON-RPC message. Returns a response object, or null for notifications.
export function handleMessage(msg) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return err(msg && msg.id, -32600, 'Invalid Request');
  }
  const isNotification = !('id' in msg);
  const { id, method, params } = msg;
  if (isNotification) return null; // notifications/initialized, notifications/cancelled, etc.

  switch (method) {
    case 'initialize': {
      const requested = params && params.protocolVersion;
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : SUPPORTED_PROTOCOL_VERSIONS[0];
      return ok(id, {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: 'Deterministic U.S. business-day math. Dates are YYYY-MM-DD. Pass a two-letter state code to include that state\'s legal holidays. Results are informational, not legal advice.',
      });
    }
    case 'ping':
      return ok(id, {});
    case 'tools/list':
      return ok(id, { tools: listTools() });
    case 'tools/call': {
      if (!params || typeof params.name !== 'string') return err(id, -32602, 'Invalid params: name is required');
      const result = callTool(params.name, params.arguments);
      if (!result) return err(id, -32602, `Unknown tool: ${params.name}`);
      return ok(id, result);
    }
    default:
      return err(id, -32601, `Method not found: ${method}`);
  }
}

// Handle a parsed POST body. Returns { status, body } where body is null for 202 Accepted.
export function handleMcpBody(parsed) {
  if (Array.isArray(parsed)) {
    if (parsed.length === 0) return { status: 400, body: err(null, -32600, 'Invalid Request: empty batch') };
    const out = parsed.map(handleMessage).filter(Boolean);
    return out.length ? { status: 200, body: out } : { status: 202, body: null };
  }
  const res = handleMessage(parsed);
  return res ? { status: 200, body: res } : { status: 202, body: null };
}

// True if the parsed body calls a tool (the only billable MCP method).
export function isBillableMcp(parsed) {
  const msgs = Array.isArray(parsed) ? parsed : [parsed];
  return msgs.some((m) => m && m.method === 'tools/call' && 'id' in m);
}
