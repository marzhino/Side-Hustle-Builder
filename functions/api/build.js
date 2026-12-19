import { stripe } from './_stripe.js';
import { ask, parseJSON, reply, clip } from './_ai.js';

const SYM = { GBP:'£', USD:'$', EUR:'€', CAD:'CA$', AUD:'A$', NZD:'NZ$', NGN:'₦', GHS:'GH₵', KES:'KSh ', ZAR:'R', INR:'₹', PKR:'Rs ', AED:'AED ', JMD:'J$', XCD:'EC$' };

export async function onRequestPost({ request, env }) {
  let b;
  try { b = await request.json(); } catch { return reply({ error: 'Something went wrong. Refresh the page.' }, 400); }
  const id = String(b?.session_id || '');
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return reply({ error: 'This link is not a valid order link.' }, 400);

  let s;
  try { s = await stripe(env, 'GET', 'checkout/sessions/' + id, { 'expand[]': 'payment_intent' }); }
  catch (e) { return reply({ error: 'We could not check your payment just now. Refresh in a minute; you will not be charged again.' }, 502); }
  if (s.payment_status !== 'paid') return reply({ error: 'This order has not been paid, so the kit cannot be made.' }, 402);
  const pi = s.payment_intent && typeof s.payment_intent === 'object' ? s.payment_intent : null;
  if (pi?.metadata?.built) return reply({ already: true, name: pi.metadata.built_name || '' });

  const m = s.metadata || {};
  const cur = SYM[m.cur] ? m.cur : 'GBP', sym = SYM[cur];
  const prompt = `I paid for a full side-business starter kit. Build it from my answers.
I have ${sym}${m.money}, ${m.hours} hours a day. I want ${sym}${m.target}/month. Currency: ${cur}.
What I'm good at / jobs I've done: ${m.skills || 'not given'}
Where I live: ${m.place || 'not given'}
What I won't do: ${m.avoid || 'nothing stated'}
${m.plan_name ? `My free plan suggested: "${m.plan_name}" - ${m.plan_line}. Build the kit around that business unless it clearly doesn't fit my answers.` : ''}

Rules: confident, practical, matter-of-fact; plain English; real current prices for where I live in ${cur}; legal and honest only (no fake reviews, no misleading claims, no income guarantees, mention any licence or registration I'd need). Make every message and post ready to copy and use, with [square brackets] only for details only I can fill (like my name or phone). The website copy must not claim reviews, awards or years of experience I haven't got.

Return JSON only:
{"name":"business name","tagline":"short tagline","summary":"3-4 sentences","weeks":[{"week":"Week 1","goal":"","tasks":["5-7 daily tasks"]},{"week":"Week 2","goal":"","tasks":[]},{"week":"Week 3","goal":"","tasks":[]},{"week":"Week 4","goal":"","tasks":[]}],"outreach":[{"label":"e.g. First message by email","subject":"","message":""},{"label":"Short WhatsApp/DM version","subject":"","message":""},{"label":"Follow-up after 3 days","subject":"","message":""},{"label":"Walk-in / phone script","subject":"","message":""}],"prices":[{"item":"","price":"${sym.trim()}...","detail":""}],"priceNote":"one line","site":{"headline":"","subheadline":"","services":[{"name":"","desc":"","price":""}],"about":"2-3 sentences, true and modest","cta":"button text","contact":"how to get in touch, with [placeholders]"},"posts":[{"platform":"","text":""},{"platform":"","text":""},{"platform":"","text":""}],"firstTen":["10 specific kinds of first customers or places to find them"],"tools":["free tools"],"registration":"what to register or check legally where I live, 1-3 sentences","straightAnswer":"honest 2-4 sentences: realistic month 3 and month 12 income, and what has to go right"}`;

  const tried = [];
  let kit;
  try {
    const { text, source } = await ask(env, { messages: [{ role: 'user', text: prompt }], json: true, maxTokens: 8000 }, tried);
    kit = parseJSON(text);
    if (!kit?.name || !Array.isArray(kit.weeks)) throw new Error('bad kit');
    kit.source = source;
  } catch (e) {
    return reply({ error: 'Our AI is busy right now, so your kit could not be made yet. Your payment is safe: refresh this page in a minute and it will try again.', tried }, 503);
  }
  kit.cur = cur;
  try {
    await stripe(env, 'POST', 'payment_intents/' + pi.id, { 'metadata[built]': new Date().toISOString(), 'metadata[built_name]': clip(kit.name, 100) });
  } catch (e) { console.log('could not mark built', e.message); }
  return reply({ kit });
}
