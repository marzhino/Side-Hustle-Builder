// Starts a Weekly Coach subscription checkout (£12.99 a month, first 7 days free) for the plan on screen.
import { paddle } from './_pay.js';
import { priceInfo } from './_pay.js';
import { limited } from './_check.js';
import { reply, clip } from './_ai.js';
import { validCur } from './_lang.js';
import { subItem } from './_coach.js';

export async function onRequestPost({ request, env }) {
  if (limited(request, 'subscribe', 10, 600)) return reply({ error: 'Too many tries. Please wait a few minutes and try again.' }, 429);
  let b; try { b = await request.json(); } catch { return reply({ error: 'Something went wrong. Refresh and try again.' }, 400); }
  if (b?.consent !== true) return reply({ error: 'Please tick the box to agree to the subscription terms.' }, 400);
  if (!priceInfo(env).enabled) return reply({ error: 'Subscriptions are not switched on yet. Please check back soon.' }, 503);
  const i = b.input || {}, now = new Date().toISOString();
  const custom = {
    kind: 'weekly-coach',
    cur: validCur(i.cur),
    lang: /^[a-z]{2}$/.test(String(b.lang || '')) ? b.lang : 'en',
    money: String(Math.max(0, Math.round(+i.money || 0))),
    hours: String(Math.min(24, Math.max(0.5, +i.hours || 3))),
    target: String(Math.max(100, Math.round(+i.target || 9000))),
    skills: clip(i.skills, 400), place: clip(i.place, 80), avoid: clip(i.avoid, 200),
    plan_name: clip(b.planName, 100), plan_line: clip(b.planLine, 300),
    consent: 'subscription-terms ' + now,
  };
  if (!custom.plan_name) return reply({ error: 'Make a plan first, then start the coach.' }, 400);
  try {
    const t = await paddle(env, 'POST', 'transactions', { items: [subItem(env)], custom_data: custom });
    return reply({ url: '/pay.html?_ptxn=' + encodeURIComponent(t.id) + '&sub=1' });
  } catch (e) {
    console.log('subscribe failed', e.message);
    return reply({ error: 'The payment page could not open. Please try again in a minute.' }, 502);
  }
}
