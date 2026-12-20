// Today's hustle ideas: 8 ideas from the built-in library, rotated daily, in the visitor's language.
// One AI translation per language per day, saved in the KITS store when it is connected.
import { IDEAS } from './_library.js';
import { ask, parseJSON, reply } from './_ai.js';
import { langName, LANG_NAMES } from './_lang.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const q = url.searchParams.get('lang') || 'en';
  const lang = Object.prototype.hasOwnProperty.call(LANG_NAMES, q) ? q : 'en';
  const day = new Date().toISOString().slice(0, 10);
  const n = Math.floor(Date.parse(day) / 86400000);
  const picks = [];
  for (let i = 0; picks.length < Math.min(8, IDEAS.length); i++) {
    const it = IDEAS[(n * 5 + i * 3) % IDEAS.length];
    if (!picks.includes(it)) picks.push(it);
    if (i > 200) break;
  }
  let ideas = picks.map(x => ({ name: x.name, line: x.sell, who: x.who }));
  let translated = lang === 'en';
  const tried = [];
  if (lang !== 'en') {
    const key = `ideas:${day}:${lang}`;
    let cached = null;
    if (env.KITS) { try { cached = await env.KITS.get(key, 'json'); } catch {} }
    if (Array.isArray(cached) && cached.length === ideas.length) { ideas = cached; translated = true; }
    else {
      try {
        const { text } = await ask(env, {
          system: `Translate side-business ideas into ${langName(lang)}. Keep each meaning exact, natural and short. Keep brand names (Google, Canva, WhatsApp) as they are. Return JSON only: {"ideas":[{"name":"","line":"","who":""}]} in the same order.`,
          messages: [{ role: 'user', text: JSON.stringify({ ideas }) }],
          json: true, maxTokens: 6000, timeoutMs: 40000,
        }, tried);
        const t = parseJSON(text);
        if (Array.isArray(t?.ideas) && t.ideas.length === ideas.length && t.ideas.every(x => x && x.name && x.line)) {
          ideas = t.ideas.map(x => ({ name: String(x.name).slice(0, 80), line: String(x.line).slice(0, 300), who: String(x.who || '').slice(0, 200) }));
          translated = true;
          if (env.KITS) { try { await env.KITS.put(key, JSON.stringify(ideas), { expirationTtl: 60 * 60 * 48 }); } catch {} }
        }
      } catch (e) { console.log('ideas translate failed', e.message); tried.push(e.message); }
    }
  }
  return reply({ day, ideas, translated, ...(translated ? {} : { tried: tried.map(t => String(t).slice(0, 80)) }) });
}
