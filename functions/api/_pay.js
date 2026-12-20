// Payments through Paddle (merchant of record: handles VAT and sales tax worldwide).
// Cloudflare > Settings > Variables and secrets:
//   PADDLE_API_KEY       (secret)  server API key from Paddle > Developer tools > Authentication
//   PADDLE_CLIENT_TOKEN  (text)    client-side token from the same page (safe to show in the browser)
//   PADDLE_ENV           (text)    "sandbox" while testing, "production" when selling for real
//   PADDLE_TEST_PUBLIC optional: set to yes to let the public use the sandbox checkout (test cards only). Off by default.
//   PRICE_PENCE   optional, full price in pence (default 2500 = £25.00, VAT included)
//   SALE_PERCENT  optional, e.g. 50 for half price; empty = no sale
//   SALE_LABEL    optional, e.g. "Christmas sale"

export function priceInfo(env) {
  const full = Math.max(100, parseInt(env.PRICE_PENCE || '2500', 10) || 2500);
  const pct = Math.min(90, Math.max(0, parseInt(env.SALE_PERCENT || '0', 10) || 0));
  const now = pct ? Math.floor(full * (100 - pct) / 100) : full;
  const sandbox = paddleEnv(env) === 'sandbox';
  return { currency: 'gbp', full, now, salePercent: pct, saleLabel: pct ? String(env.SALE_LABEL || 'Sale') : '', enabled: !!(env.PADDLE_API_KEY && env.PADDLE_CLIENT_TOKEN) && (!sandbox || String(env.PADDLE_TEST_PUBLIC || '') === 'yes'), sandbox, clientToken: String(env.PADDLE_CLIENT_TOKEN || '').trim() };
}

export function paddleEnv(env) {
  const e = String(env.PADDLE_ENV || '').trim().toLowerCase();
  if (e === 'sandbox' || e === 'production') return e;
  return /sdbx|sandbox/.test(String(env.PADDLE_API_KEY || '')) ? 'sandbox' : 'production';
}

export async function paddle(env, method, path, body) {
  const key = String(env.PADDLE_API_KEY || '').trim();
  if (!key) throw new Error('payments-off');
  const base = paddleEnv(env) === 'sandbox' ? 'https://sandbox-api.paddle.com/' : 'https://api.paddle.com/';
  const r = await fetch(base + path, {
    method,
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('paddle ' + r.status + ' ' + (d?.error?.code || ''));
  return d.data;
}
