// Maintenance switch. Turn it on or off by editing /maintenance.json in the repo:
//   {"on": true}  shows the "Update underway" page to visitors
//   {"on": false} the site works as normal
// Owner preview while it's on: open any page with ?preview=1 once (sets a cookie). ?preview=0 clears it.
// The /api/ endpoints keep working, so checks and tests still run.

const PAGE = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Update underway · SHB</title><meta name="robots" content="noindex">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#160733;color:#f7f1ff;font:17px/1.6 system-ui,sans-serif;padding:24px;overflow:hidden}
.b{position:fixed;border-radius:50%;filter:blur(70px);opacity:.5}.b1{width:50vw;height:50vw;background:#7b2ff7;top:-15vw;left:-10vw;animation:d 16s ease-in-out infinite alternate}.b2{width:40vw;height:40vw;background:#ff6b5b;bottom:-15vw;right:-10vw;animation:d 20s ease-in-out infinite alternate-reverse}
@keyframes d{to{transform:translate(6vw,5vw) scale(1.1)}}
.c{position:relative;max-width:560px;text-align:center}
h1{font-size:clamp(32px,6vw,52px);line-height:1.05;margin:0 0 14px}
.g{width:64px;height:64px;margin:0 auto 22px;border:6px solid rgb(255 255 255/.2);border-top-color:#c6ff3d;border-radius:50%;animation:s 1.1s linear infinite}
@keyframes s{to{transform:rotate(360deg)}}
p{opacity:.85;margin:8px 0}a{color:#c6ff3d}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style></head>
<body><i class="b b1"></i><i class="b b2"></i><div class="c"><div class="g" aria-hidden="true"></div>
<h1>Update underway</h1>
<p>SHB, the Side hustle builder, is being upgraded with new looks, more languages and more countries. We'll be back very soon.</p>
<p>Your saved plans and kits are safe in your browser.</p>
<p style="font-size:15px;margin-top:22px">Questions? Email <strong>jamahri21@fo.wajo.ai</strong></p></div></body></html>`;

export async function onRequest(ctx) {
  const { request, env, next } = ctx;
  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/i18n/') || url.pathname === '/maintenance.json' || /^\/(terms|privacy|refunds|contact|pricing)(\.html)?\/?$/.test(url.pathname) || /\.(css|js|json|png|jpg|svg|ico|txt)$/.test(url.pathname)) return next();

  const pv = url.searchParams.get('preview');
  if (pv === '1' || pv === '0') {
    const res = await next();
    const out = new Response(res.body, res);
    out.headers.append('set-cookie', `shb_preview=${pv}; Path=/; Max-Age=${pv === '1' ? 86400 * 7 : 0}; Secure; SameSite=Lax`);
    return out;
  }
  if (/(?:^|;\s*)shb_preview=1/.test(request.headers.get('cookie') || '')) return next();

  let on = false;
  try {
    const r = await env.ASSETS.fetch(new URL('/maintenance.json', url));
    on = !!(await r.json()).on;
  } catch {}
  if (!on) return next();
  return new Response(PAGE, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'retry-after': '1800', 'cache-control': 'no-store' } });
}
