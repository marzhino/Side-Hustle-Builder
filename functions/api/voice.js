// Natural AI voice for the plan and the plan video, using Gemini text-to-speech (the GEMINI_API_KEY the site already has).
// POST {text, lang} -> audio/wav. Cached in KV so the same words are never paid for twice.
// Cost guard: VOICE_DAILY_CAP (optional, default 400 clips a day across the whole site). Past it, the page falls back to the device voice.
import { limited } from './_check.js';
import { langName, LANG_NAMES } from './_lang.js';

const MODELS = ['gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];
const VOICE = 'Sadachbia'; // lively, friendly
const err = (m, s) => new Response(JSON.stringify({ error: m }), { status: s, headers: { 'content-type': 'application/json' } });

async function sha(s) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join(''); }

export function wav(pcm, rate = 24000) {
  const h = new DataView(new ArrayBuffer(44)), w = (o, s) => [...s].forEach((c, i) => h.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); h.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true);
  h.setUint32(24, rate, true); h.setUint32(28, rate * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); w(36, 'data'); h.setUint32(40, pcm.length, true);
  const out = new Uint8Array(44 + pcm.length); out.set(new Uint8Array(h.buffer), 0); out.set(pcm, 44); return out;
}

export function prompt(text, lang) {
  const inLang = lang && lang !== 'en' ? ` in ${langName(lang)}` : ' with a friendly British accent';
  return `Read the text below aloud${inLang}, word for word. Sound like a real, warm, upbeat person chatting one-to-one with a friend about their new side business: lively and encouraging, a smile in your voice, natural pace with small pauses between ideas. Do not read these instructions.\n\n${text}`;
}

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) return err('voice off', 503);
  if (limited(request, 'voice', 80, 600)) return err('Too many in a short time.', 429);
  let b; try { b = await request.json(); } catch { return err('bad request', 400); }
  const text = String(b?.text || '').replace(/\s+/g, ' ').trim().slice(0, 900);
  const lang = Object.prototype.hasOwnProperty.call(LANG_NAMES, b?.lang) ? b.lang : 'en';
  if (text.length < 2) return err('no text', 400);
  const key = 'tts:' + await sha(VOICE + '|' + lang + '|' + text);
  const headers = { 'content-type': 'audio/wav', 'cache-control': 'private, max-age=86400' };
  if (env.KITS) { try { const hit = await env.KITS.get(key, 'arrayBuffer'); if (hit) return new Response(hit, { headers: { ...headers, 'x-cache': 'hit' } }); } catch {} }
  // site-wide daily cap so a busy day (or abuse) can't run up the bill
  const day = 'ttsn:' + new Date().toISOString().slice(0, 10), cap = Math.max(0, parseInt(env.VOICE_DAILY_CAP || '400', 10) || 400);
  let used = 0; if (env.KITS) { try { used = parseInt(await env.KITS.get(day) || '0', 10) || 0; } catch {} }
  if (used >= cap) return err('daily limit', 429);
  for (const model of MODELS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST', signal: AbortSignal.timeout(40000),
        headers: { 'content-type': 'application/json', 'x-goog-api-key': String(env.GEMINI_API_KEY).trim() },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt(text, lang) }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } } } }),
      });
      if (!r.ok) { console.log('tts', model, r.status); continue; }
      const d = await r.json();
      const b64 = d?.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData?.data;
      if (!b64) continue;
      const pcm = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const out = wav(pcm);
      if (env.KITS) { try { await env.KITS.put(day, String(used + 1), { expirationTtl: 172800 }); await env.KITS.put(key, out, { expirationTtl: 60 * 60 * 24 * 30 }); } catch {} }
      return new Response(out, { headers: { ...headers, 'x-model': model } });
    } catch (e) { console.log('tts fail', model, e.message); }
  }
  return err('voice unavailable', 502);
}
