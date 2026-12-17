import { OPERATIONS } from './tools.js';
import { SERVER_INFO } from './mcp.js';

export function openapi(origin) {
  const paths = {};
  for (const op of OPERATIONS) {
    const required = new Set(op.input.required || []);
    paths[op.path] = {
      get: {
        operationId: op.name,
        summary: op.description,
        parameters: Object.entries(op.input.properties).map(([name, schema]) => ({
          name, in: 'query', required: required.has(name), description: schema.description, schema: stripDesc(schema),
        })),
        responses: {
          200: { description: 'Result', content: { 'application/json': { schema: { type: 'object' } } } },
          400: { description: 'Invalid input', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          402: { description: 'Payment required (only when the operator enabled x402). Body follows the x402 v1 "accepts" format; retry with an X-PAYMENT header.' },
        },
      },
    };
  }
  paths['/mcp'] = {
    post: {
      operationId: 'mcp',
      summary: 'Model Context Protocol endpoint (JSON-RPC 2.0 over Streamable HTTP, JSON responses). Methods: initialize, ping, tools/list, tools/call.',
      requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' } } } },
      responses: { 200: { description: 'JSON-RPC response' }, 202: { description: 'Notification accepted' }, 402: { description: 'Payment required for tools/call (only when x402 is enabled)' } },
    },
  };
  return {
    openapi: '3.1.0',
    info: {
      title: SERVER_INFO.title,
      version: SERVER_INFO.version,
      description: 'Deterministic U.S. business-day and deadline math: federal holidays under 5 U.S.C. 6103 with observed-date rules, plus state-office holidays for TX, CA, NY, FL, IL, PA, OH, GA, NC and MI (more states once verified). Informational only; not legal advice.',
      license: { name: 'MIT', identifier: 'MIT' },
    },
    servers: [{ url: origin }],
    paths,
    components: { schemas: { Error: { type: 'object', properties: { error: { type: 'string' } }, required: ['error'] } } },
  };
}

function stripDesc(schema) {
  const { description, ...rest } = schema;
  return rest;
}
