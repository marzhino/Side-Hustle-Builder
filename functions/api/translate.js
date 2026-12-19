// Temporary: used once to generate the static files in /i18n. Removed after use.
import { ask, parseJSON, reply } from './_ai.js';

const LANGS = { es:'Spanish', fr:'French', pt:'Portuguese (Brazil)', de:'German', ar:'Arabic', hi:'Hindi', zh:'Simplified Chinese', sw:'Swahili', yo:'Yoruba', ha:'Hausa', ig:'Igbo', zu:'Zulu', am:'Amharic', ht:'Haitian Creole', it:'Italian', pl:'Polish', tr:'Turkish', ru:'Russian', ur:'Urdu' };

export async function onRequestGet({ request, env }) {
  const lang = new URL(request.url).searchParams.get('lang');
  if (!LANGS[lang]) return reply({ error: 'unknown language' }, 400);
  const all = await (await env.ASSETS.fetch(new URL('/i18n/en.json', request.url))).json();
  const part = new URL(request.url).searchParams.get('part');
  const keys = Object.keys(all), half = Math.ceil(keys.length / 2);
  const pick = part === '1' ? keys.slice(0, half) : part === '2' ? keys.slice(half) : keys;
  const en = Object.fromEntries(pick.map(k => [k, all[k]]));
  const prompt = `Translate the values of this JSON object from English into natural, friendly ${LANGS[lang]} for a website that helps people start a side business. Rules: keep every key exactly the same; keep every placeholder in curly braces like {money} or {terms} exactly as written (do not translate inside braces) and keep them in a natural position for the sentence; keep brand names "SHB", "Claude", "Gemini" and "Google" unchanged; keep the ellipsis character where it appears; use the informal "you" where the language has it; keep it short and clear. Return only the JSON object.\n\n${JSON.stringify(en, null, 1)}`;
  try {
    const { text, source } = await ask(env, { messages: [{ role: 'user', text: prompt }], json: true, maxTokens: 8000, timeoutMs: 90000 });
    const out = parseJSON(text);
    const missing = Object.keys(en).filter(k => typeof out[k] !== 'string');
    const badPh = Object.keys(en).filter(k => typeof out[k] === 'string' && (en[k].match(/\{\w+\}/g) || []).some(p => !out[k].includes(p)));
    return reply({ lang, source, missing, badPh, strings: out });
  } catch (e) {
    return reply({ error: 'failed', tried: String(e && e.message || e).slice(0, 80) }, 503);
  }
}
