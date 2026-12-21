import { priceInfo, paddle } from './_pay.js';
import { limited } from './_check.js';
import { reply, clip } from './_ai.js';
import { validCur } from './_lang.js';

export async function onRequestPost({ request, env }) {
  if (limited(request, 'checkout', 10, 600)) return reply({ error: 'Too many messages in a short time. Please wait a few minutes and try again.' }, 429);
  let b;
  try { b = await request.json(); } catch { return reply({ error: 'Something went wrong. Refresh and try again.' }, 400); }
  if (b?.consent !== true) return reply({ error: 'Please tick the box to agree to the terms and refund policy.' }, 400);
  const p = priceInfo(env);
  if (!p.enabled) return reply({ error: 'Paid builds are not switched on yet. Please check back soon.' }, 503);
  const i = b.input || {};
  const now = new Date().toISOString();
  const custom = {
    cur: validCur(i.cur),
    lang: /^[a-z]{2}$/.test(String(b.lang || '')) ? b.lang : 'en',
    money: String(Math.max(0, Math.round(+i.money || 0))),
    hours: String(Math.min(24, Math.max(0.5, +i.hours || 3))),
    target: String(Math.max(100, Math.round(+i.target || 9000))),
    skills: clip(i.skills, 400),
    place: clip(i.place, 80),
    avoid: clip(i.avoid, 200),
    plan_name: clip(b.planName, 100),
    plan_line: clip(b.planLine, 300),
    consent: 'terms-and-refund-policy ' + now,
    marketing_opt_in: b.marketing === true ? 'yes ' + now : 'no',
  };
  const code = String(b.code || '').trim().toUpperCase().slice(0, 40);
  let discount_id;
  if (code) {
    if (!/^[A-Z0-9_-]+$/.test(code)) return reply({ error: "That discount code isn't valid." }, 400);
    try {
      const list = await paddle(env, 'GET', 'discounts?status=active&code=' + encodeURIComponent(code));
      const d = (list || []).find(x => String(x.code || '').toUpperCase() === code);
      if (!d) return reply({ error: "That discount code isn't valid or has run out." }, 400);
      discount_id = d.id;
    } catch (e) {
      console.log('discount lookup failed', e.message);
      return reply({ error: "We couldn't check that discount code. Try again, or remove it to pay full price." }, 502);
    }
  }
  try {
    const t = await paddle(env, 'POST', 'transactions', {
      ...(discount_id ? { discount_id } : {}),
      items: [{
        quantity: 1,
        price: {
          description: 'SHB starter kit, one-off',
          name: 'SHB "Build it for me" starter kit',
          tax_mode: 'internal',
          quantity: { minimum: 1, maximum: 1 },
          unit_price: { amount: String(p.now), currency_code: 'GBP' },
          product: { name: 'SHB "Build it for me" starter kit', tax_category: 'standard', description: 'A full side-business starter kit made by AI from your answers: 30-day plan, outreach messages, price sheet, one-page website and launch posts. Delivered instantly on screen.' },
        },
      }],
      custom_data: custom,
    });
    return reply({ url: '/pay.html?_ptxn=' + encodeURIComponent(t.id) });
  } catch (e) {
    console.log('checkout failed', e.message);
    return reply({ error: 'The payment page could not open. Please try again in a minute.', code: e.message }, 502);
  }
}
