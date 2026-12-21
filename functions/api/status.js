import { paddle } from './_pay.js';
import { reply } from './_ai.js';
import { limited } from './_check.js';

// Tells a browser whether a saved kit's order was refunded, so the saved copy can be removed.
// Returns only { refunded: true|false }; nothing about the order itself.
export async function onRequestPost({ request, env }) {
  if (limited(request, 'status', 30, 600)) return reply({ error: 'rate' }, 429);
  let b;
  try { b = await request.json(); } catch { return reply({ error: 'bad' }, 400); }
  const ids = (Array.isArray(b?.txns) ? b.txns : [b?.txn]).map(String).filter(x => /^txn_[a-z0-9]{10,40}$/.test(x)).slice(0, 5);
  if (!ids.length) return reply({ error: 'bad' }, 400);
  const refunded = [];
  for (const id of ids) {
    try {
      const t = await paddle(env, 'GET', 'transactions/' + id);
      const tot = Number(t?.details?.totals?.total), adj = Number(t?.details?.adjusted_totals?.total);
      if (Number.isFinite(tot) && Number.isFinite(adj) && adj < tot) refunded.push(id);
    } catch {}
  }
  return reply({ refunded: refunded.length > 0, txns: refunded });
}
