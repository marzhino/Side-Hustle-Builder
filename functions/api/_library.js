// Built-in backup plans, used only when no AI answers.
// Prices are in US dollars, then scaled by a rough local price level for each currency.
const LEVEL = { GBP: 0.8, USD: 1, EUR: 0.85, CAD: 1.3, AUD: 1.45, NZD: 1.55, NGN: 250, GHS: 5, KES: 50, ZAR: 8, INR: 25, PKR: 80, AED: 2.6, JMD: 90, XCD: 1.8,
  EGP: 15, MAD: 4.5, ETB: 30, TZS: 1000, UGX: 1500, RWF: 500, XOF: 250, XAF: 250, ZMW: 8, BWP: 6, MUR: 18, BDT: 35, LKR: 100, CNY: 4, HKD: 6, JPY: 100, KRW: 900, SGD: 0.9, MYR: 1.6, PHP: 20, IDR: 5000, SAR: 2.2, QAR: 2.4, KWD: 0.2, TRY: 15, RUB: 30, UAH: 15, PLN: 2, CZK: 13, HUF: 200, RON: 2.2, SEK: 9, NOK: 9, DKK: 6.5, CHF: 0.8, BRL: 2.5, MXN: 10, COP: 1500, ARS: 500, CLP: 450, PEN: 2, TTD: 4, BBD: 1.4, BSD: 0.9, HTG: 60 };

// price: per unit in USD; unit: what one sale is; hrs: hours per unit per month (or per job); cost: start-up cost in USD
export const IDEAS = [
  { name: 'Local listing care', kw: 'customer service sales marketing phone admin retail', price: 299, unit: 'client', monthly: true, hrs: 1.5, cost: 0,
    sell: 'You set up and run the Google Maps listing for local tradespeople and shops: photos, posts, review requests and replies, so more customers find and call them.', who: 'Local trades and small shops with fewer than 20 Google reviews.',
    tools: ['Google Business Profile', 'Canva free', 'WhatsApp Business'] },
  { name: 'Social media care for local businesses', kw: 'social instagram tiktok content marketing photos video creative', price: 350, unit: 'client', monthly: true, hrs: 5, cost: 0,
    sell: 'You plan, make and post short videos and posts for cafés, salons and gyms that have no time to do it themselves.', who: 'Independent cafés, salons, barbers and gyms posting less than once a week.',
    tools: ['CapCut free', 'Canva free', 'Meta Business Suite'] },
  { name: 'Bookkeeping for sole traders', kw: 'accounts accounting bookkeeping admin numbers excel finance office', price: 220, unit: 'client', monthly: true, hrs: 3, cost: 0,
    sell: 'You keep the books for self-employed people each month: receipts, invoices and a simple monthly summary ready for their tax return.', who: 'Self-employed tradespeople, cleaners and drivers who hate paperwork.',
    tools: ['Google Sheets', 'Wave free accounting', 'Google Drive'] },
  { name: 'Virtual assistant service', kw: 'admin office reception front desk customer service email organised assistant', price: 400, unit: 'client', monthly: true, hrs: 10, cost: 0,
    sell: 'You handle email, bookings, invoices and customer messages for busy small-business owners, a set number of hours each month.', who: 'One-person businesses: coaches, trades and consultants drowning in admin.',
    tools: ['Google Workspace free tools', 'Calendly free', 'WhatsApp Business'] },
  { name: 'CV and LinkedIn makeovers', kw: 'recruitment hr writing careers cv interview customer service', price: 120, unit: 'CV package', monthly: false, hrs: 2, cost: 0,
    sell: 'You rewrite CVs and LinkedIn profiles so people get interviews, with a quick call to find their best achievements.', who: 'Job seekers, graduates and people changing careers.',
    tools: ['Google Docs', 'Canva free CV templates', 'LinkedIn'] },
  { name: 'Recruitment for local firms', kw: 'recruitment hr hiring construction care warehouse staffing', price: 2500, unit: 'placement', monthly: false, hrs: 15, cost: 0,
    sell: 'You find and screen staff for local firms and only get paid when someone you put forward is hired.', who: 'Small construction, care and logistics firms that struggle to hire.',
    tools: ['LinkedIn', 'Indeed', 'Google Sheets'] },
  { name: 'Mobile car valeting', kw: 'driving cleaning cars delivery valet', price: 60, unit: 'valet', monthly: false, hrs: 1.5, cost: 40,
    sell: 'You clean cars inside and out at the customer\'s home or workplace, and sell monthly repeat valets.', who: 'Busy workers, families and small firms with vans.',
    tools: ['Facebook local groups', 'Nextdoor', 'WhatsApp Business'] },
  { name: 'Home and end-of-tenancy cleaning', kw: 'cleaning hotel housekeeping care', price: 150, unit: 'clean', monthly: false, hrs: 4, cost: 30,
    sell: 'You do deep cleans for tenants moving out and landlords between lets, plus regular home cleans.', who: 'Renters, landlords and letting agents.',
    tools: ['Facebook Marketplace', 'Nextdoor', 'WhatsApp Business'] },
  { name: 'Online tutoring', kw: 'teaching tutor maths english science student school university education', price: 40, unit: 'lesson', monthly: false, hrs: 1, cost: 0,
    sell: 'You teach one-to-one lessons online in a subject you are strong in, sold in blocks of 10.', who: 'Parents of school pupils before exams, and adult learners.',
    tools: ['Google Meet', 'Google Calendar', 'Canva free'] },
  { name: 'Video editing for creators', kw: 'video editing youtube tiktok creative content film', price: 300, unit: 'client', monthly: true, hrs: 6, cost: 0,
    sell: 'You turn creators\' raw footage into finished short videos each week, on a monthly package.', who: 'Podcasters, coaches and small YouTubers.',
    tools: ['CapCut free', 'DaVinci Resolve free', 'Google Drive'] },
  { name: 'Websites for local businesses', kw: 'web website computer tech design it coding', price: 600, unit: 'website', monthly: false, hrs: 8, cost: 0,
    sell: 'You build simple one-page websites with a booking or contact button, then charge a small monthly fee to keep them updated.', who: 'Local businesses with no website or a broken one.',
    tools: ['Carrd or Google Sites', 'Canva free', 'Google Business Profile'] },
  { name: 'Dog walking and pet sitting', kw: 'dogs pets animals carer walking outdoors', price: 20, unit: 'walk', monthly: false, hrs: 1, cost: 0,
    sell: 'You walk dogs during the working day and look after pets when owners go away.', who: 'Working dog owners nearby.',
    tools: ['Nextdoor', 'Facebook local groups', 'WhatsApp Business'] },
  { name: 'Help at home for older people', kw: 'carer care elderly support companionship nursing', price: 25, unit: 'hour', monthly: false, hrs: 1, cost: 0,
    sell: 'You offer companionship, shopping, lifts and help with tech for older people living at home. Check whether your country needs a background check for this work.', who: 'Older people and their adult children who live far away.',
    tools: ['Nextdoor', 'Local community boards', 'WhatsApp'] },
  { name: 'Handyman and flat-pack assembly', kw: 'construction diy building crane labour handyman tools furniture', price: 60, unit: 'hour', monthly: false, hrs: 1, cost: 50,
    sell: 'You do small jobs: flat-pack furniture, shelves, TV mounting and small repairs, priced by the hour.', who: 'Renters, busy homeowners and landlords.',
    tools: ['Facebook Marketplace', 'Nextdoor', 'WhatsApp Business'] },
  { name: 'Phone answering for small firms', kw: 'customer service call centre phone reception front desk sales', price: 300, unit: 'client', monthly: true, hrs: 6, cost: 0,
    sell: 'You answer missed calls and messages for tradespeople and book jobs into their diary, so they stop losing customers.', who: 'Sole-trader trades who miss calls while working.',
    tools: ['Google Voice or a second SIM', 'Google Calendar', 'WhatsApp Business'] },
  { name: 'Photos for local businesses', kw: 'photography photos camera creative instagram', price: 250, unit: 'shoot', monthly: false, hrs: 4, cost: 0,
    sell: 'You shoot fresh photos of food, rooms and staff for local businesses\' websites and menus, using a good phone.', who: 'Restaurants, salons, estate agents and gyms.',
    tools: ['Your phone camera', 'Snapseed free', 'Google Drive'] },
];

const round = n => { const m = n >= 1000 ? 50 : n >= 100 ? 10 : 1; return Math.max(m, Math.round(n / m) * m); };

export function libraryPlan({ cur, sym, money, hours, target, skills, avoid, usedNames }) {
  const lvl = LEVEL[cur] || 1;
  const text = (skills + ' ').toLowerCase();
  const no = (avoid || '').toLowerCase();
  const cap = hours * 22; // working hours a month
  const scored = IDEAS.map(i => {
    const price = round(i.price * lvl);
    const units = Math.ceil(target / price);
    const need = units * i.hrs;
    let s = i.kw.split(' ').filter(k => text.includes(k)).length * 3;
    s += need <= cap ? 3 : -Math.min(6, need / cap);
    if (i.cost * lvl > money) s -= 1;
    if (usedNames.some(n => n.toLowerCase() === i.name.toLowerCase())) s -= 5;
    if (no && i.kw.split(' ').some(k => no.includes(k))) s -= 8;
    return { i, price, units, need, s };
  }).sort((a, b) => b.s - a.s);
  const { i, price, units, need } = scored[0];
  const fit = Math.min(1, cap / need);
  const top = target * fit;
  const ramp = [['Month 1', 0.05], ['Month 3', 0.18], ['Month 6', 0.4], ['Month 12', 0.75], ['Month 18', 1]].map(([m, f]) => ({ m, v: Math.round(top * f) }));
  const f = n => sym + Math.round(n).toLocaleString('en');
  const per = i.monthly ? '/month' : ` per ${i.unit}`;
  return {
    name: i.name,
    oneLiner: i.sell.split('. ')[0].replace(/\.$/, '') + '.',
    whatYouSell: i.sell + (i.cost ? ` Starting kit costs about ${f(i.cost * lvl)}; pay for it from your first job.` : ' You can start with no money.'),
    whoBuys: i.who,
    prices: [
      { item: 'Free first chat or sample', price: f(0), note: 'Gets your first customers' },
      { item: i.monthly ? `Monthly plan (per ${i.unit})` : `One ${i.unit}`, price: f(price) + (i.monthly ? '/month' : ''), note: 'Your main income' },
      { item: 'Bundle of 5, paid up front', price: f(price * 4.5), note: 'Brings cash in early' },
    ],
    unitsNeeded: `${units} ${i.unit}${units === 1 ? '' : 's'}${i.monthly ? '' : ' a month'}`,
    maths: `${units} × ${f(price)}${per} = ${f(units * price)} a month. That takes about ${Math.round(need)} hours a month, and you have about ${Math.round(cap)} at ${hours} hours a day${need > cap ? ', so you will need to raise prices or get help to reach the full target' : ''}.`,
    target,
    ramp,
    days: ['Write your offer and prices on one page.', 'List 40 people or businesses who fit "who buys".', 'Message or visit 20 of them with a free first chat or sample.', 'Contact the other 20.', 'Do your first job really well and ask for a review.', 'Follow up everyone who did not reply.', 'Ask your first customer who else could use you.'],
    week: `About half your ${hours} hours a day finding customers, half doing the work.`,
    tools: i.tools,
    straightAnswer: `This is a quick plan from our built-in library, with rough local prices, so check what others charge near you. Realistically expect around ${f(ramp[1].v)} a month by month 3 and ${f(ramp[3].v)} by month 12 if you contact people every day. ${need > cap ? `Your full target needs more hours than you have, so treat ${f(top)} a month as the ceiling at these prices.` : 'Reaching the full target takes steady selling and keeping customers happy.'}`,
  };
}
