// Sends today's reminder to everyone who turned them on. Safe to call many times: each person gets at most one email a day.
// Called each morning by the GitHub Action in .github/workflows/reminders.yml.
import { reply } from './_ai.js';
import { limited } from './_check.js';
import { sendFor, today } from './_remind.js';
export async function onRequestPost({ request, env }) {
  if (limited(request, 'remindrun', 6, 3600)) return reply({ error: 'rate' }, 429);
  if (!env.KITS || !env.RESEND_API_KEY) return reply({ error: 'not configured' }, 503);
  if (new Date().getUTCHours() < 7) return reply({ error: 'too early' }, 425);
  const day = today(); let sent = 0, skipped = 0, failed = 0, cursor;
  do {
    const page = await env.KITS.list({ prefix: 'rem:', cursor, limit: 1000 });
    for (const k of page.keys) {
      const r = await env.KITS.get(k.name, 'json'); if (!r) continue;
      if (r.last === day) { skipped++; continue; }
      r.last = day; await env.KITS.put(k.name, JSON.stringify(r), { expirationTtl: 60 * 60 * 24 * 400 });
      try { await sendFor(env, r, 'daily'); sent++; } catch (e) { failed++; console.log('reminder failed', r.txn, e.message); }
      if (sent >= 90) break; // stay well inside the free email limit per run
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor && sent < 90);
  return reply({ day, sent, skipped, failed });
}
