// Shared helper: calls Google's Gemini API with the key stored in Cloudflare.
// Set GEMINI_API_KEY (secret) in Cloudflare Pages > Settings > Variables and secrets.
// Optional: GEMINI_MODEL (defaults to gemini-flash-latest).

export async function gemini(env, contents, { json = false, system } = {}) {
  if (!env.GEMINI_API_KEY) throw new Error('The site is not set up yet: the AI key is missing.');
  const model = env.GEMINI_MODEL || 'gemini-flash-latest';
  const body = {
    contents,
    generationConfig: { temperature: 0.8, ...(json ? { responseMimeType: 'application/json' } : {}) },
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify(body),
  });
  if (r.status === 429) throw new Error('Lots of people are using the builder right now. Try again in a minute.');
  if (!r.ok) throw new Error('The AI service had a problem. Try again in a minute.');
  const d = await r.json();
  const text = d?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  if (!text) throw new Error('The AI sent back an empty answer. Try again.');
  return text;
}

export const reply = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export const clip = (s, n) => String(s ?? '').slice(0, n);
