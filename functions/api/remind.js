// Daily reminders for paid kits. POST {txn,email,action:'on'|'off'|'progress',done:[ids],recent:[text]}; GET ?stop=txn&k=token unsubscribes.
import { paddle } from './_pay.js';
import { reply } from './_ai.js';
import { limited } from './_check.js';
import { sendFor, today } from './_remind.js';
const okTxn = s => /^txn_[a-z0-9]{10,40}$/.test(String(s || ''));
const page = (t, p) => new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t}</title><body style="font:17px/1.6 system-ui,sans-serif;max-width:520px;margin:60px auto;padding:0 20px;color:#14231b"><h1 style="font-size:26px">${t}</h1><p>${p}</p><p><a href="/">Back to SHB</a></p></body>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });
async function stop(env, txn, k) {
  if (!okTxn(txn) || !env.KITS) return false;
  const r = await env.KITS.get('rem:' + txn, 'json');
  if (!r || !k || r.token !== k) return false;
  await env.KITS.delete('rem:' + txn); return true;
}
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  const ok = await stop(env, u.searchParams.get('stop'), u.searchParams.get('k'));
  return ok ? page('Reminders stopped', 'You won\'t get any more daily reminder emails for this kit. Your kit is still there whenever you want it.') : page('Already stopped', 'These reminders are already off, or the link has expired.');
}
export async function onRequestPost({ request, env }) {
  if (limited(request, 'remind', 30, 600)) return reply({ error: 'Too many tries. Please wait a few minutes.' }, 429);
  if (!env.KITS) return reply({ error: 'Reminders are not available right now.' }, 503);
  // one-click unsubscribe from mail apps (body is form data, not JSON)
  const u = new URL(request.url);
  if (u.searchParams.get('stop')) { await stop(env, u.searchParams.get('stop'), u.searchParams.get('k')); return reply({ ok: true }); }
  let b; try { b = await request.json(); } catch { return reply({ error: 'bad request' }, 400); }
  const txn = String(b?.txn || '');
  if (!okTxn(txn)) return reply({ error: 'This is not a valid order number.' }, 400);
  const key = 'rem:' + txn;
  if (b.action === 'progress' || b.action === 'off') {
    const r = await env.KITS.get(key, 'json');
    if (!r) return reply({ on: false });
    if (!b.k || b.k !== r.token) return reply({ error: 'Please turn reminders on again from this device.' }, 403);
    if (b.action === 'off') { await env.KITS.delete(key); return reply({ on: false }); }
    r.done = (Array.isArray(b.done) ? b.done : []).map(String).filter(x => /^\d{1,2}\.\d{1,2}$/.test(x)).slice(0, 200);
    if (Array.isArray(b.recent)) r.recent = b.recent.map(x => String(x).slice(0, 200)).slice(-5);
    await env.KITS.put(key, JSON.stringify(r), { expirationTtl: 60 * 60 * 24 * 400 });
    return reply({ on: true, done: r.done.length });
  }
  if (b.action !== 'on' || b.consent !== true) return reply({ error: 'Please tick the box to turn reminders on.' }, 400);
  const email = String(b.email || '').trim().toLowerCase();
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/.test(email)) return reply({ error: 'Please enter a valid email address.' }, 400);
  let t; try { t = await paddle(env, 'GET', 'transactions/' + txn); } catch { return reply({ error: 'We could not check your order just now. Try again in a minute.' }, 502); }
  if (!['paid', 'completed'].includes(t.status)) return reply({ error: 'This order has not been paid.' }, 402);
  const tot = Number(t?.details?.totals?.total), adj = Number(t?.details?.adjusted_totals?.total);
  if (Number.isFinite(tot) && Number.isFinite(adj) && adj < tot) return reply({ error: 'This order was refunded.' }, 410);
  let paidWith = ''; try { paidWith = String((await paddle(env, 'GET', 'customers/' + t.customer_id)).email || '').trim().toLowerCase(); } catch {}
  if (!paidWith || paidWith !== email) return reply({ error: 'Please use the same email you paid with.' }, 403);
  const old = await env.KITS.get(key, 'json');
  const token = old?.token || [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
  const r = { txn, email, token, start: old?.start || today(), done: Array.isArray(b.done) ? b.done.map(String).filter(x => /^\d{1,2}\.\d{1,2}$/.test(x)).slice(0, 200) : (old?.done || []), recent: old?.recent || [], last: today(), on: today() };
  await env.KITS.put(key, JSON.stringify(r), { expirationTtl: 60 * 60 * 24 * 400 });
  try { await sendFor(env, r, 'welcome'); } catch (e) { console.log('welcome mail failed', e.message); return reply({ on: true, k: token, mailed: false, error: 'Reminders are on, but the first email could not be sent. We will try again tomorrow morning.' }); }
  return reply({ on: true, k: token, mailed: true });
}
