// Makes and emails each subscriber's new weekly plan once 7 days have passed since the last one.
// Safe to call many times a day. Called each morning by .github/workflows/reminders.yml.
import { reply } from './_ai.js';
import { limited } from './_check.js';
import { subStatus, makeWeek, sendWeek, DAYMS } from './_coach.js';

export async function onRequestPost({ request, env }) {
  if (limited(request, 'coachrun', 6, 3600)) return reply({ error: 'rate' }, 429);
  if (new Date().getUTCHours() < 7) return reply({ error: 'too early' }, 425);
  if (!env.KITS || !env.RESEND_API_KEY) return reply({ error: 'not configured' }, 503);
  const now = Date.now(), month = new Date().toISOString().slice(0, 7);
  let made = 0, ended = 0, skipped = 0, failed = 0, cursor;
  do {
    const page = await env.KITS.list({ prefix: 'coach:', cursor, limit: 1000 });
    for (const k of page.keys) {
      if (made >= 40) break; // keeps AI and email use small per run; the rest go on the next run
      const r = await env.KITS.get(k.name, 'json'); if (!r) continue;
      const last = r.weeks?.[r.weeks.length - 1];
      if (last && now - Date.parse(last.made) < 6.5 * DAYMS) { skipped++; continue; }
      let s; try { s = await subStatus(env, r.sub); } catch { failed++; continue; }
      if (s.status === 'canceled') { await env.KITS.delete(k.name); ended++; continue; }
      if (!s.live) { skipped++; continue; }
      try {
        r.doneTotal = (r.doneTotal || 0) + (r.done || []).length;
        const w = await makeWeek(env, r);
        r.weeks = [...(r.weeks || []), w].slice(-12); r.done = [];
        const monthly = r.lastMonthly !== month; if (monthly) r.lastMonthly = month;
        r.status = s.status;
        await env.KITS.put(k.name, JSON.stringify(r), { expirationTtl: 60 * 60 * 24 * 400 });
        if (r.email) await sendWeek(env, r, w, { monthly });
        made++;
      } catch (e) { failed++; console.log('coach week failed', r.sub, e.message); }
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor && made < 40);
  return reply({ made, ended, skipped, failed });
}
