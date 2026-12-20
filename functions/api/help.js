import { ask, reply, clip } from './_ai.js';
import { limited } from './_check.js';
import { langName } from './_lang.js';

export async function onRequestPost({ request, env }) {
  if (limited(request, 'help', 30, 600)) return reply({ error: 'Too many messages in a short time. Please wait a few minutes and try again.' }, 429);
  let body;
  try { body = await request.json(); } catch { return reply({ error: 'Something went wrong. Try again.' }, 400); }
  const msgs = (Array.isArray(body?.messages) ? body.messages : []).slice(-10)
    .map(m => ({ role: m.role === 'model' ? 'model' : 'user', text: clip(m.text, 1500) }))
    .filter(m => m.text);
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return reply({ error: 'Type a question first.' }, 400);

  const plan = body?.plan ? clip(JSON.stringify(body.plan), 4000) : 'none yet';
  const log = body?.log ? clip(JSON.stringify(body.log), 1000) : 'empty';

  const system = `You are the help box on "Side hustle builder", a free website. Visitors from any country pick their currency and fill in a sentence ("I have [money], [hours] hours a day. Build me a [target]/month side business from this.") plus their skills, where they live and what they won't do, then press "Build my plan". They get one business with prices, the sums, a first week and a straight answer on timing. Each plan is saved in their log (top right), only in their own browser, and later plans use it to get more personal.
Help them use the site and act on their plan. Be friendly, direct and brief: 2-5 short sentences, plain English, no markdown, using the currency in their plan. Reply in the language the visitor writes in; if unclear, use ${langName(body?.lang)}. Be honest about how long things take. Don't give legal, tax or investment advice beyond pointing them to their government's official website or a professional. Never suggest anything deceptive (fake reviews, misleading claims) or get-rich-quick schemes.
Their current plan: ${plan}
Their recent log: ${log}`;

  try {
    const { text } = await ask(env, { system, messages: msgs, maxTokens: 3000 });
    return reply({ reply: text.trim() });
  } catch (e) {
    return reply({ reply: 'The help chat is busy right now. Quick tips: fill in every blank on the cheque, be specific about your past jobs, then press Build my plan. Your plans are saved under Your log at the top. Try asking me again in a minute.' });
  }
}
