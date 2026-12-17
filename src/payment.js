// Optional x402-style payment gate (x402 protocol version 1, "exact" scheme).
// Isolated so the rest of the Worker never needs to know about payments.
//
// Env:
//   PAYMENT_MODE      "off" (default) | "x402"
//   PAY_TO            your receiving address (0x + 40 hex). Required in x402 mode.
//   PRICE_ATOMIC      price in USDC atomic units (6 decimals). Default "2000" = $0.002
//   FACILITATOR_URL   base URL of an x402 facilitator exposing POST /verify and POST /settle
//   FACILITATOR_AUTH  optional value sent verbatim as the Authorization header to the facilitator
//   X402_NETWORK      "base" (default) | "base-sepolia"
//
// Flow: no X-PAYMENT header -> 402 with an "accepts" list. With a header, the
// payload is sent to FACILITATOR_URL/verify; if valid, the request is served,
// then FACILITATOR_URL/settle is called and the result is returned in the
// X-PAYMENT-RESPONSE header. Failed requests (status >= 400) are not settled.

// Circle's USDC contracts. Verify against https://developers.circle.com/stablecoins/usdc-contract-addresses before going live.
export const NETWORKS = {
  base: { asset: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', extra: { name: 'USD Coin', version: '2' } },
  'base-sepolia': { asset: '0x036CbD53842c5426634e7929541eC2318f3dCF7e', extra: { name: 'USDC', version: '2' } },
};

const ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

export function paymentConfig(env = {}) {
  const mode = String(env.PAYMENT_MODE || 'off').toLowerCase();
  const network = String(env.X402_NETWORK || 'base');
  return {
    mode,
    payTo: env.PAY_TO || '',
    price: String(env.PRICE_ATOMIC || '2000'),
    facilitatorUrl: (env.FACILITATOR_URL || '').replace(/\/+$/, ''),
    facilitatorAuth: env.FACILITATOR_AUTH || '',
    network,
  };
}

export function configProblems(cfg) {
  const problems = [];
  if (cfg.mode !== 'off' && cfg.mode !== 'x402') problems.push('PAYMENT_MODE must be "off" or "x402"');
  if (cfg.mode === 'x402') {
    if (!ADDRESS_RE.test(cfg.payTo)) problems.push('PAY_TO must be set to a 0x-prefixed 40-hex-character address');
    if (!/^\d+$/.test(cfg.price) || cfg.price === '0') problems.push('PRICE_ATOMIC must be a positive integer string');
    if (!/^https?:\/\//.test(cfg.facilitatorUrl)) problems.push('FACILITATOR_URL must be set to an http(s) URL');
    if (!NETWORKS[cfg.network]) problems.push('X402_NETWORK must be "base" or "base-sepolia"');
  }
  return problems;
}

export function paymentRequirements(cfg, resourceUrl, description) {
  const net = NETWORKS[cfg.network];
  return {
    scheme: 'exact',
    network: cfg.network,
    maxAmountRequired: cfg.price,
    resource: resourceUrl,
    description,
    mimeType: 'application/json',
    payTo: cfg.payTo,
    maxTimeoutSeconds: 60,
    asset: net.asset,
    extra: net.extra,
  };
}

function b64encodeJson(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function b64decodeJson(str) {
  const bin = atob(str.trim());
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export { b64encodeJson, b64decodeJson };

function jsonResponse(status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...extraHeaders },
  });
}

function paymentRequired(requirements, error) {
  return jsonResponse(402, { x402Version: 1, error, accepts: [requirements] });
}

async function callFacilitator(cfg, path, body, fetchImpl) {
  const headers = { 'content-type': 'application/json' };
  if (cfg.facilitatorAuth) headers.authorization = cfg.facilitatorAuth;
  const res = await fetchImpl(cfg.facilitatorUrl + path, { method: 'POST', headers, body: JSON.stringify(body) });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { ok: res.ok, status: res.status, data };
}

/**
 * Wrap a handler with the payment gate.
 * @param {Request} request
 * @param {object} env
 * @param {() => Promise<Response>} handler  produces the paid response
 * @param {{description?: string, fetchImpl?: typeof fetch}} options
 */
export async function withPayment(request, env, handler, options = {}) {
  const cfg = paymentConfig(env);
  if (cfg.mode === 'off') return handler();

  const problems = configProblems(cfg);
  if (problems.length) {
    return jsonResponse(503, { error: 'Payment is enabled but misconfigured', problems });
  }

  const fetchImpl = options.fetchImpl || fetch;
  const url = new URL(request.url);
  const requirements = paymentRequirements(cfg, url.origin + url.pathname, options.description || 'US business-day calculation');

  const header = request.headers.get('x-payment');
  if (!header) return paymentRequired(requirements, 'X-PAYMENT header is required');

  let paymentPayload;
  try {
    paymentPayload = b64decodeJson(header);
  } catch {
    return paymentRequired(requirements, 'X-PAYMENT header is not valid base64-encoded JSON');
  }

  const facilitatorBody = {
    x402Version: paymentPayload.x402Version ?? 1,
    paymentPayload,
    paymentRequirements: requirements,
  };

  let verify;
  try {
    verify = await callFacilitator(cfg, '/verify', facilitatorBody, fetchImpl);
  } catch (e) {
    return jsonResponse(502, { error: 'Payment facilitator unreachable' });
  }
  if (!verify.ok || !verify.data || verify.data.isValid !== true) {
    const reason = (verify.data && verify.data.invalidReason) || `verify failed (HTTP ${verify.status})`;
    return paymentRequired(requirements, `Payment invalid: ${reason}`);
  }

  const response = await handler();
  if (response.status >= 400) return response; // do not charge for failed calls

  let settle;
  try {
    settle = await callFacilitator(cfg, '/settle', facilitatorBody, fetchImpl);
  } catch (e) {
    return jsonResponse(502, { error: 'Payment facilitator unreachable during settlement' });
  }
  if (!settle.ok || !settle.data || settle.data.success !== true) {
    const reason = (settle.data && (settle.data.errorReason || settle.data.error)) || `settle failed (HTTP ${settle.status})`;
    return paymentRequired(requirements, `Payment settlement failed: ${reason}`);
  }

  const headers = new Headers(response.headers);
  headers.set('x-payment-response', b64encodeJson({
    success: true,
    transaction: settle.data.transaction,
    network: settle.data.network || cfg.network,
    payer: settle.data.payer || verify.data.payer,
  }));
  headers.set('access-control-expose-headers', 'x-payment-response');
  return new Response(response.body, { status: response.status, headers });
}
