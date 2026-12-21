// SHB Weekly Coach: £12.99 a month with a 7-day free trial, billed by Paddle.
// Each subscriber is stored in KV as coach:<subscription id>. A fresh weekly plan is made each week from
// their business plan and what they ticked off last week, and emailed through Resend.
import { paddle } from './_pay.js';
import { ask, parseJSON, clip } from './_ai.js';
import { sendMail, shell, SITE } from './_mail.js';

export const SUB_PENCE = 1299;
export const TRIAL_DAYS = 7;
const DAY = 86400000;
export const okSub = s => /^sub_[a-z0-9]{10,40}$/.test(String(s || ''));
export const okTxn = s => /^txn_[a-z0-9]{10,40}$/.test(String(s || ''));
export const token = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
export const coachUrl = r => `${SITE}/coach.html?sub=${encodeURIComponent(r.sub)}&k=${encodeURIComponent(r.token)}`;
const LIVE = ['active', 'trialing'];

// The Paddle price for the subscription. Uses the catalog price in SUB_PRICE_ID when set,
// otherwise an equivalent one-off price defined here (same amount, monthly, 7-day trial).
export function subItem(env) {
  const id = String(env.SUB_PRICE_ID || '').trim();
  if (/^pri_[a-z0-9]{10,40}$/.test(id)) return { price_id: id, quantity: 1 };
  return {
    quantity: 1,
    price: {
      description: 'SHB Weekly Coach, monthly',
      name: 'SHB Weekly Coach',
      tax_mode: 'internal',
      billing_cycle: { interval: 'month', frequency: 1 },
      trial_period: { interval: 'day', frequency: TRIAL_DAYS },
      quantity: { minimum: 1, maximum: 1 },
      unit_price: { amount: String(SUB_PENCE), currency_code: 'GBP' },
      product: { name: 'SHB Weekly Coach', tax_category: 'standard', description: 'A fresh side-business plan every week based on your progress, a monthly check-in, and help when you are stuck. First 7 days free, then £12.99 a month. Cancel any time.' },
    },
  };
}

// Paddle status for a subscription, plus the links Paddle gives for cancelling and updating the card.
export async function subStatus(env, subId) {
  const s = await paddle(env, 'GET', 'subscriptions/' + subId);
  return {
    status: s.status,
    live: LIVE.includes(s.status),
    trialEnds: s.status === 'trialing' ? (s.next_billed_at || null) : null,
    nextBill: s.next_billed_at || null,
    cancelAt: s.scheduled_change?.action === 'cancel' ? s.scheduled_change.effective_at : null,
    cancelUrl: s.management_urls?.cancel || null,
    updateUrl: s.management_urls?.update_payment_method || null,
    customerId: s.customer_id,
  };
}

// Ask the AI for one week of steps. Falls back to a simple plan built from the business plan if the AI is unavailable.
export async function makeWeek(env, r) {
  const idx = (r.weeks?.length || 0) - 1; // position of last week in the stored list (ticks are saved as "<position>.<task>")
  const n = (r.count || r.weeks?.length || 0) + 1; // week number shown to the subscriber
  r.count = n;
  const last = r.weeks?.[idx];
  const done = last ? last.tasks.filter((_, i) => (r.done || []).includes(`${idx}.${i}`)) : [];
  const missed = last ? last.tasks.filter((_, i) => !(r.done || []).includes(`${idx}.${i}`)) : [];
  const p = r.plan || {};
  const prompt = `You are a practical side-business coach. Write week ${n} of a coaching plan for this person.
Business: ${p.name} - ${p.line}
Their money to start: ${p.money} ${p.cur}. Hours a day: ${p.hours}. Monthly target: ${p.target} ${p.cur}. Skills and jobs they listed (use EVERY one somewhere): ${p.skills}. Area: ${p.place}. Things to avoid: ${p.avoid || 'none'}.
${n === 1 ? 'This is their first week.' : `Last week they finished: ${done.join('; ') || 'nothing yet'}. Not finished: ${missed.join('; ') || 'nothing'}.`}
Write in ${p.langName || 'English'}. Be specific, honest and doable in their hours. Never promise income. Carry over anything unfinished that still matters.
Reply with JSON only: {"focus":"one sentence on this week's main goal","tasks":["5 to 7 short, concrete tasks"],"tip":"one practical tip","check":"one question to ask themselves at the end of the week"}`;
  let w;
  try {
    const { text } = await ask(env, { messages: [{ role: 'user', text: prompt }], json: true, maxTokens: 1500, timeoutMs: 30000 });
    w = parseJSON(text);
  } catch { w = null; }
  const tasks = (Array.isArray(w?.tasks) ? w.tasks : []).map(t => clip(t, 240)).filter(Boolean).slice(0, 7);
  if (tasks.length < 3) {
    return { n, made: new Date().toISOString().slice(0, 10), focus: `Week ${n}: keep ${p.name || 'your business'} moving.`, tasks: [...missed.slice(0, 3), 'Message five people who could buy from you.', 'Post one example of your work.', 'Write down what worked this week and what did not.'].slice(0, 6), tip: 'Small steps every day beat one big push.', check: 'Who did I speak to this week who could buy from me?' };
  }
  return { n, made: new Date().toISOString().slice(0, 10), focus: clip(w.focus, 300), tasks, tip: clip(w.tip, 300), check: clip(w.check, 200) };
}

export function weekMail(r, w, { monthly = false, welcome = false } = {}) {
  const blocks = [
    { h: 'This week\'s focus', p: w.focus },
    { h: 'Your steps', items: w.tasks },
    ...(w.tip ? [{ h: 'Tip', p: w.tip }] : []),
    ...(w.check ? [{ h: 'At the end of the week, ask yourself', p: w.check }] : []),
  ];
  if (monthly) {
    const total = (r.weeks || []).reduce((a, x) => a + x.tasks.length, 0), done = (r.doneTotal || 0);
    blocks.unshift({ h: 'Your monthly check-in', p: `You've been with the Weekly Coach for ${r.weeks.length} weeks and ticked off ${done} of ${total} steps. Look back at what brought in money or replies, and do more of that this month. If something isn't working, open your coach page and ask the help box.` });
  }
  const title = welcome ? `Welcome to your Weekly Coach: week 1 of ${r.plan?.name || 'your business'}` : `Week ${w.n} · ${r.plan?.name || 'Your business'}: your plan for this week`;
  return shell({ title, lead: welcome ? 'Your first 7 days are free. Here is your plan for this week. Tick steps off on your coach page and next week\'s plan will build on what you did.' : 'Here is your fresh plan for this week, built on what you did last week.', blocks, button: { label: 'Open my coach page', url: coachUrl(r) }, foot: "You're getting this because you subscribed to the SHB Weekly Coach. Cancel any time from your coach page." });
}

export async function sendWeek(env, r, w, opts) {
  const m = weekMail(r, w, opts);
  await sendMail(env, { to: r.email, subject: m.subject || (opts?.welcome ? 'Welcome to your SHB Weekly Coach' : `Week ${w.n}: your SHB plan for this week`), html: m.html, text: m.text });
}

export const DAYMS = DAY;
