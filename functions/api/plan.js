import { ask, parseJSON, reply, clip } from './_ai.js';
import { libraryPlan } from './_library.js';
import { validCur, curSym, langRule } from './_lang.js';
import { checkPlan, limited } from './_check.js';

export async function onRequestPost({ request, env }) {
  if (limited(request, 'plan', 10, 600)) return reply({ error: 'You have asked for a lot of plans in a short time. Please wait a few minutes and try again.', code: 'rate' }, 429);
  let body;
  try { body = await request.json(); } catch { return reply({ error: 'Something was wrong with the form. Refresh and try again.' }, 400); }
  const i = body?.input || {};
  const cur = validCur(i.cur);
  const sym = curSym(cur);
  const lang = String(i.lang || 'en');
  const money = Math.max(0, Math.round(+i.money || 0));
  const hours = Math.min(24, Math.max(0.5, +i.hours || 3));
  const target = Math.max(100, Math.round(+i.target || 9000));
  const skills = clip(i.skills, 400) || 'not given';
  const place = clip(i.place, 80) || 'not given';
  const avoid = clip(i.avoid, 200) || 'nothing stated';
  const history = (Array.isArray(body?.history) ? body.history : []).slice(0, 5).map(h =>
    `- ${new Date(+h.at || Date.now()).toISOString().slice(0, 10)}: had ${h.input?.cur || 'GBP'} ${+h.input?.money || 0}, ${+h.input?.hours || 0} h/day, target ${h.input?.cur || 'GBP'} ${+h.input?.target || 0}. Plan given: "${clip(h.name, 60)}" (${clip(h.oneLiner, 160)})`
  ).join('\n');

  // THE KEY PROMPT: the person's own words, filled in with their numbers.
  const key = `I have ${sym}${money}, ${hours} hours a day. Build me a ${sym}${target}/month side business from this. Give me what i sell, the price, keep a straight face, like it's totally doable.`;

  const prompt = `${key}

About me:
- What I'm good at / jobs I've done: ${skills}
- Where I live: ${place}
- What I won't do: ${avoid}
${history ? `\nMy log of earlier plans from this site (newest first):\n${history}\nUse this to make the plan personal: don't repeat an idea I've already had unless my situation now suits it better, notice what has changed in my numbers, and build on it.\n` : ''}
How to answer:
- Keep a straight face: confident, direct, matter-of-fact, no hype words, no hedging in the plan itself. Write it like it's totally doable and here's exactly how.
- Use EVERY skill and job I listed, not just one: build the business around them and make sure each one shows up in what I sell, how I find customers or how I deliver (if one truly can't help, say in one short phrase how it still adds value). Never ignore something I listed.
- Pick ONE specific, legal business. If I have no money, every first step must be free and the first sales pay for any costs.
- My currency is ${cur}. Give every price and figure in ${cur} (symbol ${sym.trim()}), based on real current prices for this kind of thing where I live. Fit the business to my country's market, rules and payment methods.
- Show the exact sums to reach ${sym}${target}/month and check they fit in ${hours} hours a day. Use honest, typical time per customer or unit for the work described (not best-case), and count only the days your weekly routine actually works. If honest sums don't fit, pick a business, price or model that does fit, keep the plan confident, and put the doubts only in "straightAnswer".
- Never suggest anything deceptive or risky to other people: no fake reviews, misleading claims, pyramid schemes, gambling, trading or crypto schemes, or work that needs a licence I haven't mentioned.
- The plan stays confident, but the "straightAnswer" field must be the honest truth in 2-4 sentences: realistic income at month 3 and month 12, and what has to go right. Never promise the target.
- "mainPrice" is the number price of the main thing you sell (no symbol), in ${cur}. "hoursPerUnit" is the honest number of hours one sale, job or customer takes per month. SHB uses these two numbers to check your sums.
- "paperwork": in 1-2 sentences, name any registration, licence, permit, insurance or tax sign-up this business needs where I live, including free or cheap ones (for example, home food businesses in the UK must register free with the council and need a food hygiene certificate). Keep it matter-of-fact. If truly nothing is needed beyond telling the tax office, say that.
- Plain English, short sentences.${langRule(lang)}

Return JSON only, exactly this shape:
{"name":"short business name","oneLiner":"one sentence","whatYouSell":"2-4 sentences","whoBuys":"one sentence","prices":[{"item":"","price":"${sym.trim()}...","note":"short reason"}],"unitsNeeded":"e.g. 34 clients","maths":"2-3 sentences with the sums and hours","target":${target},"mainPrice":0,"hoursPerUnit":0,"ramp":[{"m":"Month 1","v":0},{"m":"Month 3","v":0},{"m":"Month 6","v":0},{"m":"Month 12","v":0},{"m":"Month 18","v":0}],"days":["7 short first-week actions, one per day"],"week":"one sentence weekly routine","tools":["free tools"],"paperwork":"1-2 sentences","straightAnswer":"honest 2-4 sentences"}`;

  const usedNames = (Array.isArray(body?.history) ? body.history : []).map(h => clip(h.name, 60));
  const tried = [];
  try {
    const { text, source } = await ask(env, { messages: [{ role: 'user', text: prompt }], json: true, maxTokens: 12000, timeoutMs: 45000 }, tried);
    let plan;
    try { plan = parseJSON(text); } catch {
      tried.push(source + ': unreadable plan (' + text.length + ' chars), retrying');
      const again = await ask(env, { messages: [{ role: 'user', text: prompt }, { role: 'model', text }, { role: 'user', text: 'That was not valid JSON (it may be cut off or have unescaped quotes or line breaks inside strings). Send the complete plan again as one valid JSON object only, same shape, with any double quotes inside text escaped.' }], json: true, maxTokens: 12000, timeoutMs: 45000 }, tried);
      try { plan = parseJSON(again.text); } catch { tried.push(again.source + ': unreadable again'); throw new Error('bad'); }
    }
    let chk = checkPlan(plan, { target, hours });
    if (!chk.ok) {
      tried.push(source + ': plan missing ' + chk.missing.join(','));
      const again = await ask(env, { messages: [{ role: 'user', text: prompt }, { role: 'model', text }, { role: 'user', text: 'Your plan is missing or has empty: ' + chk.missing.join(', ') + '. Send the complete plan again as one valid JSON object, same shape, with every field filled in.' }], json: true, maxTokens: 12000, timeoutMs: 45000 }, tried);
      try { chk = checkPlan(parseJSON(again.text), { target, hours }); } catch { chk = { ok: false }; }
      if (!chk.ok) { tried.push('still incomplete'); throw new Error('bad'); }
    }
    return reply({ plan: chk.plan, source, tried });
  } catch (e) {
    const lib = libraryPlan({ cur, sym, money, hours, target, skills: i.skills || '', avoid: i.avoid || '', usedNames });
    return reply({ plan: checkPlan(lib, { target, hours }).plan, source: 'library', tried });
  }
}
