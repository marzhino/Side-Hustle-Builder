// Fakes for Paddle, the AI providers and Cloudflare KV, so the server functions can be tested without real services.
export function fakeKV({ failPut = false } = {}) {
  const m = new Map();
  return {
    m,
    async get(k, t) { const v = m.get(k); if (v == null) return null; return t === 'json' ? JSON.parse(v) : v; },
    async put(k, v) { if (failPut) throw new Error('kv down'); m.set(k, v); },
    async delete(k) { m.delete(k); },
  };
}
export const goodKit = { name: 'Shine Squad', tagline: 't', summary: 's', weeks: [{ week: 'W1', goal: 'g', tasks: ['a'] }, { week: 'W2', goal: 'g', tasks: ['b'] }], outreach: [{ label: 'Email', subject: 'Hi', message: 'Hello' }], prices: [{ item: 'Valet', price: '£25', detail: '' }], site: { headline: 'h' }, posts: [], firstTen: [], tools: [], registration: '', straightAnswer: 'Honest answer' };
export const goodPlan = { name: 'Shine Squad', oneLiner: 'Car valeting.', whatYouSell: 'Valets.', whoBuys: 'Families', prices: [{ item: 'Valet', price: '£25', note: '' }], unitsNeeded: '360 valets', maths: 'm', target: 9000, mainPrice: 25, hoursPerUnit: 1.5, ramp: [{ m: 'Month 1', v: 500 }, { m: 'Month 18', v: 50000 }], days: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], week: 'w', tools: ['Canva'], straightAnswer: 'Honest.' };

// state: { txn, customerEmail, aiTexts:[...], aiFail, patchFail, calls:[] }
export function installFetch(state) {
  state.calls = [];
  globalThis.fetch = async (u, o = {}) => {
    const method = o.method || 'GET';
    state.calls.push(method + ' ' + u);
    const ok = data => ({ ok: true, status: 200, json: async () => ({ data }) });
    if (u.includes('paddle.com/transactions/') && method === 'GET') return ok(state.txn);
    if (u.includes('paddle.com/transactions/') && method === 'PATCH') {
      if (state.patchFail) return { ok: false, status: 500, json: async () => ({}) };
      state.txn.custom_data = JSON.parse(o.body).custom_data; return ok({});
    }
    if (u.includes('paddle.com/transactions') && method === 'POST') { state.lastTxnBody = JSON.parse(o.body); return ok({ id: 'txn_01testtesttesttest' }); }
    if (u.includes('paddle.com/customers/')) return ok({ email: state.customerEmail || 'buyer@example.com' });
    if (u.includes('anthropic.com')) {
      if (state.aiFail) return { ok: false, status: 529, json: async () => ({ error: { type: 'overloaded_error' } }) };
      const text = state.aiTexts.length > 1 ? state.aiTexts.shift() : state.aiTexts[0];
      return { ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text }] }) };
    }
    if (u.includes('googleapis.com')) return { ok: false, status: 503, json: async () => ({}) };
    return { ok: false, status: 404, json: async () => ({}) };
  };
}
export const post = (body, ip = '1.1.1.1') => new Request('https://x/api', { method: 'POST', body: JSON.stringify(body), headers: { 'cf-connecting-ip': ip } });
export const paidTxn = (extra = {}) => ({ id: 'txn_01testtesttesttest', status: 'completed', customer_id: 'ctm_1', custom_data: { cur: 'GBP', lang: 'en', money: '0', hours: '3', target: '9000' }, details: { totals: { total: '2500' }, adjusted_totals: { total: '2500' } }, ...extra });
