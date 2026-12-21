// Sends email through Resend. Needs RESEND_API_KEY (a Cloudflare secret). From address uses the verified sending domain.
export const FROM = 'SHB Side hustle builder <hello@thesidehustlebuilder.com>';
export const SITE = 'https://side-hustle-builder.pages.dev';
export async function sendMail(env, { to, subject, html, text, unsubUrl }) {
  const key = String(env.RESEND_API_KEY || '').trim();
  if (!key) throw new Error('mail-off');
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [to], subject, html, text, ...(unsubUrl ? { headers: { 'List-Unsubscribe': `<${unsubUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } } : {}) }),
    signal: AbortSignal.timeout(15000),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('resend ' + r.status + ' ' + (d?.name || d?.message || ''));
  return d.id;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function shell({ title, lead, blocks = [], button, unsubUrl, foot }) {
  const b = blocks.map(x => `<h3 style="margin:22px 0 6px;font-size:16px">${esc(x.h)}</h3>${x.items ? `<ul style="margin:0;padding-left:20px">${x.items.map(i => `<li style="margin:4px 0">${esc(i)}</li>`).join('')}</ul>` : `<p style="margin:0">${esc(x.p)}</p>`}`).join('');
  const html = `<!doctype html><html><body style="margin:0;background:#f3f6f4;font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif;color:#14231b"><div style="max-width:560px;margin:0 auto;padding:24px"><div style="background:#fff;border-radius:16px;padding:26px 24px;border:1px solid #dfe8e2">
<div style="font-weight:800;color:#1d6b4a;font-size:14px;margin-bottom:10px">SHB · Side hustle builder</div><h1 style="font-size:22px;line-height:1.25;margin:0 0 10px">${esc(title)}</h1><p style="margin:0">${esc(lead)}</p>${b}
${button ? `<p style="margin:26px 0 6px"><a href="${esc(button.url)}" style="background:#1d6b4a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:700;display:inline-block">${esc(button.label)}</a></p>` : ''}
</div><p style="font-size:12px;color:#6b7c72;margin:14px 6px">${esc(foot || "You're getting this because you turned on daily reminders for your SHB starter kit.")} SHB doesn't guarantee any income.${unsubUrl ? ` <a href="${esc(unsubUrl)}" style="color:#6b7c72">Stop these reminders</a>.` : ''}</p></div></body></html>`;
  const text = [title, '', lead, ...blocks.flatMap(x => ['', x.h + ':', ...(x.items ? x.items.map(i => '- ' + i) : [x.p])]), ...(button ? ['', button.label + ': ' + button.url] : []), '', unsubUrl ? 'Stop these reminders: ' + unsubUrl : ''].join('\n');
  return { html, text };
}
