// Checks and tidies plans and kits from the AI before anyone sees them.
// The AI's own figures are treated as estimates; SHB recalculates the key sums itself.

const str = (v, n = 2000) => (typeof v === 'string' ? v : v == null ? '' : String(v)).trim().slice(0, n);
const arr = (v, n = 20) => (Array.isArray(v) ? v.slice(0, n) : []);
const num = v => { const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[^0-9.]/g, '')); return Number.isFinite(x) ? x : NaN; };

// Returns { ok, plan, missing }. ok=false means the plan is not usable.
export function checkPlan(raw, { target, hours }) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const plan = {
    name: str(p.name, 100),
    oneLiner: str(p.oneLiner, 300),
    whatYouSell: str(p.whatYouSell, 1500),
    whoBuys: str(p.whoBuys, 500),
    prices: arr(p.prices, 8).map(x => ({ item: str(x?.item, 120), price: str(x?.price, 60), note: str(x?.note, 200) })).filter(x => x.item || x.price),
    unitsNeeded: str(p.unitsNeeded, 120),
    maths: str(p.maths, 1200),
    target: num(p.target) > 0 ? num(p.target) : target,
    ramp: arr(p.ramp, 8).map(r => ({ m: str(r?.m, 30), v: Math.max(0, Math.round(num(r?.v) || 0)) })).filter(r => r.m),
    days: arr(p.days, 10).map(d => str(d, 300)).filter(Boolean),
    week: str(p.week, 400),
    tools: arr(p.tools, 10).map(t => str(t, 100)).filter(Boolean),
    paperwork: str(p.paperwork, 600),
    straightAnswer: str(p.straightAnswer, 1200),
    mainPrice: num(p.mainPrice),
    hoursPerUnit: num(p.hoursPerUnit),
  };
  const missing = ['name', 'oneLiner', 'whatYouSell', 'straightAnswer'].filter(k => !plan[k]);
  if (!plan.prices.length) missing.push('prices');
  if (plan.days.length < 3) missing.push('days');
  // Ramp can't sensibly go above the target.
  plan.ramp = plan.ramp.map(r => ({ ...r, v: Math.min(r.v, Math.round(plan.target * 1.2)) }));
  plan.calc = calcSums(plan, { hours });
  return { ok: missing.length === 0, plan, missing };
}

// SHB's own arithmetic from the plan's main price and time per sale.
export function calcSums(plan, { hours }) {
  let price = plan.mainPrice;
  if (!(price > 0)) {
    const ps = (plan.prices || []).map(x => num(x.price)).filter(v => v > 0);
    price = ps.length ? Math.max(...ps) : NaN; // fall back to the highest listed price
  }
  const target = +plan.target || 0;
  const hoursAvailable = Math.round(Math.max(0.5, +hours || 0) * 22);
  const out = { hoursAvailable, hourlyNeeded: hoursAvailable ? Math.round(target / hoursAvailable) : null };
  if (price > 0 && target > 0) {
    out.price = Math.round(price * 100) / 100;
    out.salesNeeded = Math.ceil(target / price);
    if (plan.hoursPerUnit > 0) {
      out.hoursPerSale = plan.hoursPerUnit;
      out.hoursNeeded = Math.round(out.salesNeeded * plan.hoursPerUnit);
      out.fits = out.hoursNeeded <= hoursAvailable;
    }
  }
  return out;
}

// Kits: require the core parts, fill any missing optional parts with empty values.
export function checkKit(raw) {
  const k = raw && typeof raw === 'object' ? raw : {};
  const weeks = arr(k.weeks, 6).map(w => ({ week: str(w?.week, 40), goal: str(w?.goal, 300), tasks: arr(w?.tasks, 10).map(t => str(t, 300)).filter(Boolean) })).filter(w => w.tasks.length);
  const kit = {
    name: str(k.name, 100), tagline: str(k.tagline, 200), summary: str(k.summary, 1500), weeks,
    outreach: arr(k.outreach, 6).map(o => ({ label: str(o?.label, 80), subject: str(o?.subject, 200), message: str(o?.message, 3000) })).filter(o => o.message),
    prices: arr(k.prices, 10).map(x => ({ item: str(x?.item, 120), price: str(x?.price, 60), detail: str(x?.detail, 300) })).filter(x => x.item || x.price),
    priceNote: str(k.priceNote, 300),
    site: { headline: str(k.site?.headline, 150), subheadline: str(k.site?.subheadline, 300), services: arr(k.site?.services, 8).map(s => ({ name: str(s?.name, 100), desc: str(s?.desc, 400), price: str(s?.price, 60) })), about: str(k.site?.about, 800), cta: str(k.site?.cta, 50), contact: str(k.site?.contact, 400) },
    posts: arr(k.posts, 6).map(x => ({ platform: str(x?.platform, 40), text: str(x?.text, 2000) })).filter(x => x.text),
    firstTen: arr(k.firstTen, 12).map(x => str(x, 300)).filter(Boolean),
    tools: arr(k.tools, 12).map(x => str(x, 100)).filter(Boolean),
    registration: str(k.registration, 800), straightAnswer: str(k.straightAnswer, 1200),
  };
  const missing = [];
  if (!kit.name) missing.push('name');
  if (kit.weeks.length < 2) missing.push('weeks');
  if (!kit.outreach.length) missing.push('outreach');
  if (!kit.straightAnswer) missing.push('straightAnswer');
  return { ok: missing.length === 0, kit, missing };
}

// Light per-visitor request limit. Counts live in this server's memory, so it slows abuse
// from one place rather than being a hard global cap.
const hits = new Map();
export function limited(request, route, max, windowSec) {
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  const key = route + '|' + ip, now = Date.now();
  const list = (hits.get(key) || []).filter(t => now - t < windowSec * 1000);
  if (list.length >= max) { hits.set(key, list); return true; }
  list.push(now); hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 3600e3) hits.delete(k);
  return false;
}
