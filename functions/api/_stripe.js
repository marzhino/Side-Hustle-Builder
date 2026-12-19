// Stripe helpers. Cloudflare > Settings > Variables and secrets:
//   STRIPE_SECRET_KEY (secret)  sk_test_... while testing, sk_live_... when selling for real
//   PRICE_PENCE   optional, full price in pence (default 2500 = £25.00)
//   SALE_PERCENT  optional, e.g. 50 for half price; leave empty for no sale
//   SALE_LABEL    optional, e.g. "Christmas sale"

export function priceInfo(env) {
  const full = Math.max(100, parseInt(env.PRICE_PENCE || '2500', 10) || 2500);
  const pct = Math.min(90, Math.max(0, parseInt(env.SALE_PERCENT || '0', 10) || 0));
  const now = pct ? Math.floor(full * (100 - pct) / 100) : full;
  return { currency: 'gbp', full, now, salePercent: pct, saleLabel: pct ? String(env.SALE_LABEL || 'Sale') : '' , live: !!env.STRIPE_SECRET_KEY && String(env.STRIPE_SECRET_KEY).trim().startsWith('sk_live_'), enabled: !!env.STRIPE_SECRET_KEY };
}

export async function stripe(env, method, path, params) {
  const key = String(env.STRIPE_SECRET_KEY || '').trim();
  if (!key) throw new Error('payments-off');
  const body = params ? new URLSearchParams(params).toString() : undefined;
  const r = await fetch('https://api.stripe.com/v1/' + path + (method === 'GET' && body ? '?' + body : ''), {
    method,
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/x-www-form-urlencoded' },
    body: method === 'GET' ? undefined : body,
    signal: AbortSignal.timeout(20000),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('stripe ' + r.status + ' ' + (d?.error?.code || d?.error?.type || ''));
  return d;
}
