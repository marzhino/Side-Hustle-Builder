import { sendMail, shell, SITE } from './_mail.js';
export const tasksOf = kit => (kit?.weeks || []).flatMap((w, wi) => (w.tasks || []).map((t, ti) => ({ id: `${wi}.${ti}`, week: w.week, text: String(t) })));
export const today = () => new Date().toISOString().slice(0, 10);
export const unsubUrl = r => `${SITE}/api/remind?stop=${encodeURIComponent(r.txn)}&k=${encodeURIComponent(r.token)}`;
export function message(r, kit, kind) {
  const all = tasksOf(kit), done = new Set(r.done || []);
  const left = all.filter(t => !done.has(t.id)), finished = all.filter(t => done.has(t.id));
  const day = Math.max(1, Math.floor((Date.parse(today()) - Date.parse(r.start)) / 86400000) + 1);
  const name = kit?.name || 'your side business';
  const next = left.slice(0, 3).map(t => t.text);
  const recent = (r.recent || []).slice(-3);
  const button = { label: 'Open my kit and tick off steps', url: `${SITE}/build.html?txn=${encodeURIComponent(r.txn)}` };
  if (kind === 'welcome') return { subject: `Daily reminders are on for ${name}`, ...shell({ title: `You're set up, ${name} starts now`, lead: `Each morning we'll send one short email: what you've done so far and your next step. Tick steps off in your kit and the reminders keep up.`, blocks: [{ h: 'Your first steps', items: next.length ? next : ['Open your kit and read Week 1.'] }], button, unsubUrl: unsubUrl(r) }) };
  if (!left.length) return { subject: `You've finished every step of ${name}`, ...shell({ title: 'All 30 days ticked off', lead: `That's every step in your kit done (${finished.length}/${all.length}). Keep going with what's working: more of the outreach that got replies, and ask happy customers for a review.`, blocks: [], button, unsubUrl: unsubUrl(r) }) };
  return { subject: `Day ${day} · ${name}: your next step`, ...shell({ title: `Day ${day} of ${name}`, lead: `Progress: ${finished.length} of ${all.length} steps done (${Math.round(finished.length / Math.max(1, all.length) * 100)}%). ${finished.length ? 'Nice work, keep the streak going.' : 'No steps ticked yet. Start small: just the first one today.'}`, blocks: [...(recent.length ? [{ h: 'Recently done', items: recent }] : []), { h: next.length > 1 ? 'Next steps' : 'Next step', items: next }], button, unsubUrl: unsubUrl(r) }) };
}
export async function sendFor(env, r, kind) {
  const kit = await env.KITS.get('kit:' + r.txn, 'json');
  if (!kit) throw new Error('no-kit');
  const m = message(r, kit, kind);
  await sendMail(env, { to: r.email, subject: m.subject, html: m.html, text: m.text, unsubUrl: unsubUrl(r) });
}
