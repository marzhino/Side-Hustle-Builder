// Calls the AI. Tries Claude first, then Gemini, so the site keeps working
// if Claude credit runs out or Gemini is busy.
// Cloudflare > Settings > Variables and secrets:
//   ANTHROPIC_API_KEY (secret)  from platform.claude.com
//   GEMINI_API_KEY    (secret)  from aistudio.google.com   (optional backup)
//   CLAUDE_MODEL  optional, default claude-haiku-5-5
//   GEMINI_MODEL  optional, default gemini-flash-latest

async function claude(env, { system, messages, maxTokens, timeoutMs }) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs || 30000),
    headers: { 'content-type': 'application/json', 'x-api-key': String(env.ANTHROPIC_API_KEY).trim(), 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: env.CLAUDE_MODEL || 'claude-haiku-5-5',
      max_tokens: maxTokens,
      ...(system ? { system } : {}),
      messages: messages.map(m => ({ role: m.role === 'model' ? 'assistant' : 'user', content: m.text })),
    }),
  });
  if (!r.ok) { let t=''; try { t=(await r.json())?.error?.type||''; } catch {} throw new Error('claude ' + r.status + ' ' + t); }
  const d = await r.json();
  if (d.stop_reason === 'max_tokens') console.log('claude hit max_tokens');
  return (d.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
}

async function gemini(env, { system, messages, json, timeoutMs }) {
  const model = env.GEMINI_MODEL || 'gemini-flash-latest';
  const body = {
    contents: messages.map(m => ({ role: m.role === 'model' ? 'model' : 'user', parts: [{ text: m.text }] })),
    generationConfig: { temperature: 0.8, ...(json ? { responseMimeType: 'application/json' } : {}) },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs || 25000),
    headers: { 'content-type': 'application/json', 'x-goog-api-key': String(env.GEMINI_API_KEY).trim() },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error('gemini ' + r.status);
  const d = await r.json();
  return d?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
}

// Returns { text, source } or throws if no AI answered.
export async function ask(env, { system, messages, json = false, maxTokens = 2000, timeoutMs }, tried = []) {
  const order = [];
  if (env.ANTHROPIC_API_KEY) order.push(['claude', claude]);
  if (env.GEMINI_API_KEY) order.push(['gemini', gemini]);
  for (const [name, fn] of order) {
    try {
      const text = await fn(env, { system, messages, json, maxTokens, timeoutMs });
      if (text && text.trim()) return { text, source: name, tried };
    } catch (e) { console.log('AI failed', name, e.message); tried.push(name + ': ' + e.message); }
  }
  throw new Error('no-ai');
}

export function parseJSON(text) {
  const t = String(text).trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  return JSON.parse(a >= 0 ? t.slice(a, b + 1) : t);
}

export const reply = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export const clip = (s, n) => String(s ?? '').slice(0, n);
