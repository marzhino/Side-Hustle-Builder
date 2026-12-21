// Builds the Google-friendly idea pages from the idea library:
//   /ideas/index.html, /ideas/<slug>.html, /sitemap.xml, /robots.txt
// Run: node scripts/gen-ideas.mjs   (set SITE=https://your-domain to change the address used in links)
import { writeFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
import { IDEAS } from '../functions/api/_library.js';

const SITE = (process.env.SITE || 'https://side-hustle-builder.pages.dev').replace(/\/$/, '');
const GBP = 0.8; // same rough UK price level the library uses
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const slug = s => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const nice = n => n >= 100 ? Math.round(n / 10) * 10 : n >= 20 ? Math.round(n / 5) * 5 : Math.max(1, Math.round(n));
const gbp = n => '£' + nice(n).toLocaleString('en-GB');
const hrs = h => (Math.round(h * 10) / 10).toString().replace(/\.0$/, '');
const fonts = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..100,400..800&family=Caveat:wght@700&family=Sora:wght@400;600;800&family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">';
const head = (title, desc, path) => `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="article"><meta property="og:url" content="${SITE}${path}">
${fonts}
<link rel="stylesheet" href="/site.css">
<script src="/listen.js" defer></script>
<script>try{const l=localStorage.getItem('shb-look');if(l)document.documentElement.dataset.look=l}catch{}</script>
<style>.facts{width:100%;border-collapse:collapse;margin:8px 0 4px}.facts th,.facts td{text-align:left;padding:9px 6px;border-bottom:1px solid var(--line)}.facts td{font-weight:700}.rel{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;padding:0;list-style:none}.rel a{display:block;padding:12px 14px;border:1px solid var(--line);border-radius:12px;text-decoration:none}.crumb{font-size:14px;opacity:.75}</style>
</head>
<body>
<header class="top"><div class="wrap"><a class="brand" href="/">Side hustle builder</a><nav class="links"><a href="/">Build a plan</a><a href="/ideas/">Hustle gallery</a><a href="/build.html">Find my kit</a><a href="/support.html">Support</a></nav></div></header>
<main class="page"><div class="wrap">`;
const foot = `</div></main>
<footer class="bottom"><div class="wrap"><span>SHB · Side hustle builder</span><span><a href="/terms.html">Terms</a> · <a href="/privacy.html">Privacy</a> · <a href="/pricing.html">Pricing</a> · <a href="/refunds.html">Refunds</a> · <a href="/contact.html">Contact</a> · <a href="/support.html">Support</a></span></div></footer>
</body>
</html>
`;

function sums(i, target) {
  const price = nice(i.price * GBP);
  const sales = Math.ceil(target / price);
  const hours = Math.round(sales * i.hrs);
  return { sales, hours, perDay: hours / 22 };
}

function page(i, idx) {
  const s = slug(i.name), path = `/ideas/${s}.html`;
  const per = i.monthly ? `per ${i.unit} a month` : `per ${i.unit}`;
  const t5 = sums(i, 500), t1 = sums(i, 1000);
  const start = i.cost > 0 ? `about ${gbp(i.cost * GBP)}` : '£0';
  const title = `Start a ${i.name.toLowerCase()} side hustle: prices, hours and sums | SHB`;
  const desc = `${i.sell} Typical UK price ${gbp(i.price * GBP)} ${per}, start-up cost ${start}, and how many sales it takes to make £500 or £1,000 a month.`;
  const related = [1, 2, 3, 4, 5, 6].map(k => IDEAS[(idx + k * 7) % IDEAS.length]).filter((x, n, a) => x !== i && a.indexOf(x) === n).slice(0, 4);
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: `Start a ${i.name} side hustle`, description: desc, publisher: { '@type': 'Organization', name: 'SHB Side hustle builder' }, mainEntityOfPage: SITE + path };
  return [s, head(title, desc, path) + `
<p class="crumb"><a href="/ideas/">Hustle gallery</a></p>
<h1>${esc(i.name)}: a side hustle you can start</h1>
<div class="card">
<h2>What you sell</h2>
<p>${esc(i.sell)}</p>
<h2>Who buys</h2>
<p>${esc(i.who)}</p>
</div>
<div class="card">
<h2>The numbers (rough UK guide)</h2>
<table class="facts">
<tr><th>Typical price</th><td>${gbp(i.price * GBP)} ${esc(per)}</td></tr>
<tr><th>Time it takes</th><td>about ${hrs(i.hrs)} hours ${esc(per)}</td></tr>
<tr><th>Start-up cost</th><td>${start}</td></tr>
<tr><th>To make £500 a month</th><td>${t5.sales} ${esc(i.unit)}${t5.sales === 1 ? '' : 's'}${i.monthly ? ' a month' : ''}, about ${t5.hours} hours (${hrs(t5.perDay)} a working day)</td></tr>
<tr><th>To make £1,000 a month</th><td>${t1.sales} ${esc(i.unit)}${t1.sales === 1 ? '' : 's'}${i.monthly ? ' a month' : ''}, about ${t1.hours} hours (${hrs(t1.perDay)} a working day)</td></tr>
</table>
<p class="soft">These are rough guides. Check what others near you charge, and remember income isn't guaranteed: it depends on finding customers.</p>
</div>
<div class="card">
<h2>Free tools to run it</h2>
<ul>${i.tools.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
<h2>Paperwork to check</h2>
<p>Check with your local council whether this needs registering or a licence, think about insurance if you work with the public or in people's homes, and tell HMRC once you start earning.</p>
</div>
<div class="card">
<h2>Get your own plan for this idea</h2>
<p>SHB writes you a free, personal plan in about a minute: what to sell, what to charge where you live, and the sums to your own monthly target, using your money and hours. Works in any country and currency.</p>
<p><a class="btn" href="/?idea=${encodeURIComponent(i.name)}">Build my free plan for this idea</a></p>
</div>
<h2>More side hustle ideas</h2>
<ul class="rel">${related.map(r => `<li><a href="/ideas/${slug(r.name)}.html">${esc(r.name)}</a></li>`).join('')}</ul>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
` + foot];
}

mkdirSync('ideas', { recursive: true });
for (const f of readdirSync('ideas')) if (f.endsWith('.html')) unlinkSync('ideas/' + f);
const seen = new Set();
for (const [n, i] of IDEAS.entries()) {
  const [s, html] = page(i, n);
  if (seen.has(s)) throw new Error('Two ideas make the same page name: ' + s);
  seen.add(s); writeFileSync(`ideas/${s}.html`, html);
}
const sorted = [...IDEAS].sort((a, b) => a.name.localeCompare(b.name));
writeFileSync('ideas/index.html', head(`Hustle gallery: ${IDEAS.length} side hustle ideas with prices, hours and sums | SHB`, `${IDEAS.length} side hustle ideas you can start with little or no money, each with typical UK prices, hours, start-up cost and the sums to £500 or £1,000 a month.`, '/ideas/') + `
<h1>Hustle gallery</h1>
<p class="crumb">${IDEAS.length} side hustle ideas</p>
<p>Each idea shows what you'd sell, who buys, rough UK prices, the hours it takes and how many sales it needs to make £500 or £1,000 a month. Pick one, then get a free personal plan for it.</p>
<ul class="rel">${sorted.map(i => `<li><a href="/ideas/${slug(i.name)}.html">${esc(i.name)}</a></li>`).join('')}</ul>
<p><a class="btn" href="/">Build a free plan</a></p>
` + foot);
const today = new Date().toISOString().slice(0, 10);
const urls = ['/', '/ideas/', '/pricing.html', '/support.html', '/contact.html', '/terms.html', '/privacy.html', '/refunds.html', ...[...seen].map(s => `/ideas/${s}.html`)];
writeFileSync('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
writeFileSync('robots.txt', `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /build.html\nDisallow: /pay.html\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`${seen.size} idea pages, sitemap with ${urls.length} addresses, site ${SITE}`);
