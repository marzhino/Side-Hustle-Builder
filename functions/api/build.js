import { paddle } from './_pay.js';
import { ask, parseJSON, reply, clip } from './_ai.js';
import { validCur, curSym, langRule } from './_lang.js';
import { checkKit, limited } from './_check.js';


export async function onRequestPost({ request, env }) {
  if (limited(request, 'build', 20, 600)) return reply({ error: 'Too many tries in a short time. Please wait a few minutes and refresh.' }, 429);
  let b;
  try { b = await request.json(); } catch { return reply({ error: 'Something went wrong. Refresh the page.' }, 400); }
  const id = String(b?.txn || '');
  if (!/^txn_[a-z0-9]{10,40}$/.test(id)) return reply({ error: 'This link is not a valid order link.' }, 400);

  let t;
  try { t = await paddle(env, 'GET', 'transactions/' + id); }
  catch (e) { return reply({ error: 'We could not check your payment just now. Refresh in a minute; you will not be charged again.' }, 502); }
  if (!['paid', 'completed'].includes(t.status)) return reply({ error: 'This order has not been paid yet, so the kit cannot be made. If you just paid, wait a few seconds and refresh.' }, 402);
  const tot = Number(t?.details?.totals?.total), adj = Number(t?.details?.adjusted_totals?.total);
  if (Number.isFinite(tot) && Number.isFinite(adj) && adj < tot) return reply({ refunded: true, error: 'This order was refunded, so the kit can no longer be opened. If you think this is a mistake, email us with your order number.' }, 410);
  const m = t.custom_data || {};
  // Already made once: get it back on any device with the email used to pay.
  // An exact copy comes from storage if the KITS store is connected; otherwise the kit is re-made from the saved answers (up to 3 times).
  const remakes = parseInt(m.remakes || '0', 10) || 0;
  if (m.built) {
    const email = String(b.email || '').trim().toLowerCase();
    if (!email) return reply({ needEmail: true, name: m.built_name || '' });
    let paidWith = '';
    try { paidWith = String((await paddle(env, 'GET', 'customers/' + t.customer_id)).email || '').trim().toLowerCase(); } catch {}
    if (!paidWith || paidWith !== email) return reply({ needEmail: true, wrong: true, name: m.built_name || '' });
    if (env.KITS) { try { const k = await env.KITS.get('kit:' + id, 'json'); if (k) return reply({ kit: k, again: true }); } catch {} }
    if (remakes >= 3) return reply({ error: 'This kit has already been re-made 3 times. Email us with your order number and we will send you a copy.' }, 429);
  }
  if (!m.built && env.KITS) {
    try {
      const k = await env.KITS.get('kit:' + id, 'json');
      if (k) { await markBuilt(env, id, m, k, 0); return reply({ kit: k }); }
    } catch {}
  }
  // Lock so two refreshes at once don't build two different kits.
  if (env.KITS) {
    try {
      const lk = await env.KITS.get('lock:' + id);
      if (lk && Date.now() - +lk < 170000) return reply({ building: true, error: 'Your kit is still being made. Keep this page open; it will appear by itself.' }, 202);
      await env.KITS.put('lock:' + id, String(Date.now()), { expirationTtl: 180 });
    } catch {}
  }
  const cur = validCur(m.cur), sym = curSym(cur);
  const prompt = `I paid for a full side-business starter kit. Build it from my answers.
I have ${sym}${m.money}, ${m.hours} hours a day. I want ${sym}${m.target}/month. Currency: ${cur}.
What I'm good at / jobs I've done: ${m.skills || 'not given'}
Where I live: ${m.place || 'not given'}
What I won't do: ${m.avoid || 'nothing stated'}
${m.plan_name ? `My free plan suggested: "${m.plan_name}" - ${m.plan_line}. Build the kit around that business unless it clearly doesn't fit my answers.` : ''}

Rules: use EVERY skill and job I listed (each should show up in the offer, outreach, posts or tasks; never ignore one); confident, practical, matter-of-fact; plain English; real current prices for where I live in ${cur}; legal and honest only (no fake reviews, no misleading claims, no income guarantees, mention any licence or registration I'd need).${langRule(m.lang)} Make every message and post ready to copy and use, with [square brackets] only for details only I can fill (like my name or phone). The website copy must not claim reviews, awards or years of experience I haven't got.

Return JSON only:
{"name":"business name","tagline":"short tagline","summary":"3-4 sentences","weeks":[{"week":"Week 1","goal":"","tasks":["5-7 daily tasks"]},{"week":"Week 2","goal":"","tasks":[]},{"week":"Week 3","goal":"","tasks":[]},{"week":"Week 4","goal":"","tasks":[]}],"outreach":[{"label":"e.g. First message by email","subject":"","message":""},{"label":"Short WhatsApp/DM version","subject":"","message":""},{"label":"Follow-up after 3 days","subject":"","message":""},{"label":"Walk-in / phone script","subject":"","message":""}],"prices":[{"item":"","price":"${sym.trim()}...","detail":""}],"priceNote":"one line","site":{"headline":"","subheadline":"","services":[{"name":"","desc":"","price":""}],"about":"2-3 sentences, true and modest","cta":"button text","contact":"how to get in touch, with [placeholders]"},"posts":[{"platform":"","text":""},{"platform":"","text":""},{"platform":"","text":""}],"firstTen":["10 specific kinds of first customers or places to find them"],"tools":["free tools"],"registration":"what to register or check legally where I live, 1-3 sentences","straightAnswer":"honest 2-4 sentences: realistic month 3 and month 12 income, and what has to go right"}`;

  const tried = [];
  let kit;
  try {
    const { text, source } = await ask(env, { messages: [{ role: 'user', text: prompt }], json: true, maxTokens: 20000, timeoutMs: 120000 }, tried);
    let chk = checkKit(parseJSON(text));
    if (!chk.ok) {
      tried.push('kit missing ' + chk.missing.join(','));
      const again = await ask(env, { messages: [{ role: 'user', text: prompt }, { role: 'model', text }, { role: 'user', text: 'Your kit is missing or has empty: ' + chk.missing.join(', ') + '. Send the complete kit again as one valid JSON object, same shape, every part filled in.' }], json: true, maxTokens: 20000, timeoutMs: 120000 }, tried);
      chk = checkKit(parseJSON(again.text));
      if (!chk.ok) throw new Error('bad kit');
    }
    kit = chk.kit; kit.source = source;
  } catch (e) {
    await unlock(env, id);
    return reply({ error: 'Our AI is busy right now, so your kit could not be made yet. Your payment is safe: refresh this page in a minute and it will try again.', tried }, 503);
  }
  kit.cur = cur;
  // Save the kit first and confirm it, then mark the order as built.
  let saved = false;
  if (env.KITS) {
    try {
      await env.KITS.put('kit:' + id, JSON.stringify(kit), { expirationTtl: 60 * 60 * 24 * 400 });
      saved = true;
    } catch (e) { console.log('kit not stored', e.message); }
  }
  await markBuilt(env, id, m, kit, m.built ? remakes + 1 : 0);
  await unlock(env, id);
  return reply({ kit, again: !!m.built, saved });
}

async function markBuilt(env, id, m, kit, remakes) {
  try {
    await paddle(env, 'PATCH', 'transactions/' + id, { custom_data: { ...m, built: m.built || new Date().toISOString(), built_name: clip(kit.name, 100), remakes: String(remakes) } });
  } catch (e) { console.log('could not mark built', e.message); }
}
async function unlock(env, id) { if (env.KITS) { try { await env.KITS.delete('lock:' + id); } catch {} } }
