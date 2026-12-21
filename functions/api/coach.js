// Weekly Coach for subscribers. POST {action:'start',txn} after checkout; {action:'get'|'progress',sub,k,...} from the coach page.
import { paddle } from './_pay.js';
import { limited } from './_check.js';
import { reply } from './_ai.js';
import { langName } from './_lang.js';
import { okSub, okTxn, token, subStatus, makeWeek, sendWeek } from './_coach.js';

const TTL = 60 * 60 * 24 * 400;
const view = (r, s) => ({ sub: r.sub, plan: { name: r.plan?.name, line: r.plan?.line }, weeks: r.weeks, done: r.done || [], status: s?.status || r.status, trialEnds: s?.trialEnds || null, nextBill: s?.nextBill || null, cancelAt: s?.cancelAt || null, cancelUrl: s?.cancelUrl || null, updateUrl: s?.updateUrl || null });

export async function onRequestPost({ request, env }) {
  if (limited(request, 'coach', 40, 600)) return reply({ error: 'Too many tries. Please wait a few minutes.' }, 429);
  if (!env.KITS) return reply({ error: 'The coach is not available right now.' }, 503);
  let b; try { b = await request.json(); } catch { return reply({ error: 'bad request' }, 400); }

  if (b.action === 'start') {
    const txn = String(b.txn || '');
    if (!okTxn(txn)) return reply({ error: 'This is not a valid order number.' }, 400);
    let t; try { t = await paddle(env, 'GET', 'transactions/' + txn); } catch { return reply({ error: 'We could not check your order just now. Try again in a minute.' }, 502); }
    if (!['paid', 'completed'].includes(t.status) || !okSub(t.subscription_id)) return reply({ error: 'This subscription has not started yet. If you just paid, wait a few seconds and refresh.', wait: true }, 409);
    const key = 'coach:' + t.subscription_id;
    let r = await env.KITS.get(key, 'json');
    if (r) return reply({ sub: r.sub, k: r.token });
    let s; try { s = await subStatus(env, t.subscription_id); } catch { return reply({ error: 'We could not check your subscription just now. Try again in a minute.' }, 502); }
    if (!s.live) return reply({ error: 'This subscription is not active.' }, 410);
    let email = ''; try { email = String((await paddle(env, 'GET', 'customers/' + t.customer_id)).email || '').trim().toLowerCase(); } catch {}
    const c = t.custom_data || {};
    r = { sub: t.subscription_id, txn, email, token: token(), start: new Date().toISOString().slice(0, 10), status: s.status,
      plan: { name: c.plan_name, line: c.plan_line, cur: c.cur, money: c.money, hours: c.hours, target: c.target, skills: c.skills, place: c.place, avoid: c.avoid, lang: c.lang, langName: langName(c.lang || 'en') },
      weeks: [], done: [], doneTotal: 0, lastMonthly: new Date().toISOString().slice(0, 7) };
    r.weeks.push(await makeWeek(env, r));
    await env.KITS.put(key, JSON.stringify(r), { expirationTtl: TTL });
    if (email) { try { await sendWeek(env, r, r.weeks[0], { welcome: true }); } catch (e) { console.log('coach welcome failed', e.message); } }
    return reply({ sub: r.sub, k: r.token });
  }

  const sub = String(b.sub || '');
  if (!okSub(sub)) return reply({ error: 'This coach link is not valid.' }, 400);
  const key = 'coach:' + sub, r = await env.KITS.get(key, 'json');
  if (!r || !b.k || b.k !== r.token) return reply({ error: 'This coach link is not valid. Use the link from your latest coach email.' }, 403);

  if (b.action === 'progress') {
    const n = r.weeks.length - 1;
    r.done = (Array.isArray(b.done) ? b.done : []).map(String).filter(x => new RegExp('^' + n + '\\.\\d{1,2}$').test(x)).slice(0, 20);
    await env.KITS.put(key, JSON.stringify(r), { expirationTtl: TTL });
    return reply({ ok: true, done: r.done.length });
  }
  if (b.action === 'get') {
    let s = null; try { s = await subStatus(env, sub); } catch {}
    if (s && s.status !== r.status) { r.status = s.status; await env.KITS.put(key, JSON.stringify(r), { expirationTtl: TTL }); }
    return reply(view(r, s));
  }
  return reply({ error: 'bad request' }, 400);
}
