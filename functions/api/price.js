import { priceInfo } from './_stripe.js';
import { reply } from './_ai.js';

export async function onRequestGet({ env }) {
  const p = priceInfo(env);
  return reply({ full: p.full, now: p.now, salePercent: p.salePercent, saleLabel: p.saleLabel, enabled: p.enabled, test: p.enabled && !p.live });
}
