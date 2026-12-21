// Maintenance switch. Turn it on or off by editing /maintenance.json in the repo:
//   {"on": true, "progress": 40, "eta": "2 hours", "note": "optional message"}  shows the "Update underway" page with a progress bar
//   {"on": false} the site works as normal
// Owner preview while it's on: open any page with ?preview=1 once (sets a cookie). ?preview=0 clears it.
// The /api/ endpoints keep working, so checks and tests still run.

const PAGE = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Update underway · SHB</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="60">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#160733;color:#f7f1ff;font:17px/1.6 system-ui,sans-serif;padding:24px;overflow:hidden}
.b{position:fixed;border-radius:50%;filter:blur(70px);opacity:.5}.b1{width:50vw;height:50vw;background:#7b2ff7;top:-15vw;left:-10vw;animation:d 16s ease-in-out infinite alternate}.b2{width:40vw;height:40vw;background:#ff6b5b;bottom:-15vw;right:-10vw;animation:d 20s ease-in-out infinite alternate-reverse}
@keyframes d{to{transform:translate(6vw,5vw) scale(1.1)}}
.c{position:relative;max-width:560px;text-align:center}
h1{font-size:clamp(32px,6vw,52px);line-height:1.05;margin:0 0 14px}

.pb{height:12px;border-radius:99px;background:rgb(255 255 255/.15);overflow:hidden;margin:22px auto 8px;max-width:420px}.pb i{display:block;height:100%;width:var(--p);border-radius:99px;background:linear-gradient(90deg,#ff6b5b,#c6ff3d);transition:width 1s;position:relative;overflow:hidden}.pb i::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgb(255 255 255/.45) 50%,transparent 70%);animation:sh 1.8s linear infinite}@keyframes sh{from{transform:translateX(-100%)}to{transform:translateX(100%)}}.pm{font-size:15px;opacity:.9}
.g{width:64px;height:64px;margin:0 auto 22px;border:6px solid rgb(255 255 255/.2);border-top-color:#c6ff3d;border-radius:50%;animation:s 1.1s linear infinite}
@keyframes s{to{transform:rotate(360deg)}}
p{opacity:.85;margin:8px 0}a{color:#c6ff3d}
@media (prefers-reduced-motion:reduce){.b{animation:none!important}.g{animation-duration:1.6s}}</style></head>
<body><i class="b b1"></i><i class="b b2"></i><div class="c"><div class="g" aria-hidden="true"></div>
<h1>Update underway</h1>
<p>{{NOTE}}</p>
<div class="pb" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="{{P}}" aria-label="Update progress"><i style="--p:{{P}}%"></i></div>
<p class="pm"><strong>{{P}}% done</strong>{{ETA}}</p>
<p>Your saved plans and kits are safe in your browser.</p>
<p style="font-size:15px;margin-top:22px">Questions? Email <strong>jamahri21@fo.wajo.ai</strong></p></div></body></html>`;

export async function onRequest(ctx) {
  const { request, env, next } = ctx;
  const url = new URL(request.url);
  // Security: API calls that change things must come from SHB's own pages (stops other sites using our AI credit), and stay small.
  if (url.pathname.startsWith('/api/') && request.method !== 'GET' && request.method !== 'HEAD' && !(url.pathname === '/api/remind' && url.searchParams.get('stop'))) {
    const origin = request.headers.get('origin') || '';
    const okOrigin = /^https:\/\/([a-z0-9-]+\.)?side-hustle-builder\.pages\.dev$/.test(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    if (!okOrigin) return new Response(JSON.stringify({ error: 'This request must come from the SHB website.' }), { status: 403, headers: { 'content-type': 'application/json' } });
    const len = Number(request.headers.get('content-length') || 0);
    if (len > 65536) return new Response(JSON.stringify({ error: 'That message is too long.' }), { status: 413, headers: { 'content-type': 'application/json' } });
  }
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/i18n/') || url.pathname === '/maintenance.json' || url.pathname === '/robots.txt' || url.pathname === '/sitemap.xml' || /^\/(terms|privacy|refunds|contact|pricing)(\.html)?\/?$/.test(url.pathname) || /\.(css|js|json|png|jpg|svg|ico|txt)$/.test(url.pathname)) return next();

  const pv = url.searchParams.get('preview');
  if (pv === '1' || pv === '0') {
    const res = await next();
    const out = new Response(res.body, res);
    out.headers.append('set-cookie', `shb_preview=${pv}; Path=/; Max-Age=${pv === '1' ? 86400 * 7 : 0}; Secure; SameSite=Lax`);
    return out;
  }
  if (/(?:^|;\s*)shb_preview=1/.test(request.headers.get('cookie') || '')) return next();

  let on = false, cfg = {};
  try {
    const r = await env.ASSETS.fetch(new URL('/maintenance.json', url));
    cfg = await r.json(); on = !!cfg.on;
    // Safety net: an optional "until" time switches maintenance off by itself, so it can't be left on by mistake.
    if (on && cfg.until && Date.now() > Date.parse(cfg.until)) on = false;
  } catch {}
  if (!on) return next();
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const p = Math.max(0, Math.min(100, Math.round(+cfg.progress || 0)));
  const note = cfg.note ? esc(cfg.note) : "SHB, the Side hustle builder, is being upgraded with improvements from our users' feedback. We'll be back soon.";
  const eta = cfg.eta ? ' · back in about ' + esc(cfg.eta) : '';
  const html = PAGE.replaceAll('{{P}}', p).replace('{{NOTE}}', note).replace('{{ETA}}', eta);
  return new Response(html, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'retry-after': '1800', 'cache-control': 'no-store' } });
}
