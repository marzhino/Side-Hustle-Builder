import { priceInfo, stripe } from './_stripe.js';
import { reply, clip } from './_ai.js';

const CUR = ['GBP','USD','EUR','CAD','AUD','NZD','NGN','GHS','KES','ZAR','INR','PKR','AED','JMD','XCD'];

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return reply({ error: 'Something went wrong. Refresh and try again.' }, 400); }
  if (b?.consent !== true) return reply({ error: 'Please tick the box to agree to the terms and to get your build straight away.' }, 400);
  const p = priceInfo(env);
  if (!p.enabled) return reply({ error: 'Paid builds are not switched on yet. Please check back soon.' }, 503);
  const i = b.input || {};
  const origin = new URL(request.url).origin;
  const meta = {
    cur: CUR.includes(i.cur) ? i.cur : 'GBP',
    money: String(Math.max(0, Math.round(+i.money || 0))),
    hours: String(Math.min(24, Math.max(0.5, +i.hours || 3))),
    target: String(Math.max(100, Math.round(+i.target || 9000))),
    skills: clip(i.skills, 400),
    place: clip(i.place, 80),
    avoid: clip(i.avoid, 200),
    plan_name: clip(b.planName, 100),
    plan_line: clip(b.planLine, 300),
    consent: 'immediate-supply-and-terms ' + new Date().toISOString(),
    marketing_opt_in: b.marketing === true ? 'yes ' + new Date().toISOString() : 'no',
  };
  const params = {
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'gbp',
    'line_items[0][price_data][unit_amount]': String(p.now),
    'line_items[0][price_data][product_data][name]': 'SHB "Build it for me" starter kit',
    'line_items[0][price_data][product_data][description]': 'Your full side-business starter kit, made by AI from your answers: 30-day plan, outreach messages, price sheet, one-page website and launch posts. Delivered instantly on screen.',
    allow_promotion_codes: 'true',
    customer_creation: 'always',
    success_url: origin + '/build.html?session_id={CHECKOUT_SESSION_ID}',
    cancel_url: origin + '/#build',
    'custom_text[submit][message]': 'Your starter kit is made and shown straight after payment. By paying you agree to the SHB terms and that you lose the 14-day cancellation right once the kit is supplied.',
  };
  for (const [k, v] of Object.entries(meta)) params['metadata[' + k + ']'] = v;
  for (const [k, v] of Object.entries(meta)) params['payment_intent_data[metadata][' + k + ']'] = v;
  try {
    const s = await stripe(env, 'POST', 'checkout/sessions', params);
    return reply({ url: s.url });
  } catch (e) {
    console.log('checkout failed', e.message);
    return reply({ error: 'The payment page could not open. Please try again in a minute.', code: e.message }, 502);
  }
}
