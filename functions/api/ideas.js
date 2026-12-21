// Today's hustle ideas: 8 ideas from the built-in library, rotated daily, in the visitor's language.
// One AI translation per language per day, saved in the KITS store when it is connected.
import { IDEAS } from './_library.js';
import { ask, parseJSON, reply } from './_ai.js';
import { langName, LANG_NAMES } from './_lang.js';
import { limited } from './_check.js';

const ONLINE = /online|remote|digital|social|virtual|email|web|video|design|writ|tutor|admin|data|edit|podcast|youtube|canva|copy|translat|transcri/i;
const WEEKEND = /event|party|wedding|market|weekend|car|garden|clean|photo|bak|cake|craft|tutor|dog|pet|valet|lift|music|dj/i;
const FILTERS = {
  all: () => true,
  free: i => !i.cost,
  online: i => ONLINE.test(i.kw + ' ' + i.name),
  local: i => !ONLINE.test(i.kw + ' ' + i.name),
  weekend: i => WEEKEND.test(i.kw + ' ' + i.name),
};
const slug = s => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const q = url.searchParams.get('lang') || 'en';
  const lang = Object.prototype.hasOwnProperty.call(LANG_NAMES, q) ? q : 'en';
  const day = new Date().toISOString().slice(0, 10);
  // Wheel controls: ?filter=all|free|online|local|weekend and ?shuffle=0-9 pick a different set of 8.
  const fq = url.searchParams.get('filter') || 'all';
  const filter = FILTERS[fq] ? fq : 'all';
  const shuffle = Math.min(9, Math.max(0, parseInt(url.searchParams.get('shuffle') || '0', 10) || 0));
  const pool = IDEAS.filter(FILTERS[filter]);
  const list = pool.length >= 4 ? pool : IDEAS;
  const n = Math.floor(Date.parse(day) / 86400000) + shuffle * 7;
  const picks = [];
  for (let i = 0; picks.length < Math.min(8, list.length); i++) {
    const it = list[(n * 5 + i * 3) % list.length];
    if (!picks.includes(it)) picks.push(it);
    if (i > 400) break;
  }
  let ideas = picks.map(x => ({ name: x.name, line: x.sell, who: x.who }));
  const slugs = picks.map(x => slug(x.name));
  let translated = lang === 'en';
  const tried = [];
  if (lang !== 'en') {
    const key = `ideas:${day}:${lang}:${filter}:${shuffle}`;
    let cached = null;
    if (env.KITS) { try { cached = await env.KITS.get(key, 'json'); } catch {} }
    if (Array.isArray(cached) && cached.length === ideas.length) { ideas = cached; translated = true; }
    else if (!limited(request, 'ideas-tr', 20, 600)) {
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
  ideas = ideas.map((x, i) => ({ ...x, slug: slugs[i] }));
  return reply({ day, filter, shuffle, ideas, translated, ...(translated ? {} : { tried: tried.map(t => String(t).slice(0, 80)) }) });
}
