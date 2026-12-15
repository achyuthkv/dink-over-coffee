import supabase from './_lib/supabase.js';
import { rateLimit } from './_lib/rateLimit.js';

// Emails the Dink Over Coffee team when someone asks for a club page.
// Called by the host app right after request_community succeeds, with the
// requester's own session token. Only that person's newest pending
// request is announced, and only once (request_notified_at).

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const FROM_EMAIL = 'Dink Over Coffee <play@dinkovercoffee.com>';
const NOTIFY_TO = process.env.HOST_REQUEST_NOTIFY_EMAIL || 'dinkovercoffee@gmail.com';
const SITE = 'https://www.dinkovercoffee.com';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function buildHtml(c, requester) {
  const row = (label, value) => value ? `<tr><td style="padding:6px 0;font-size:13px;color:#5d7a71;width:110px;vertical-align:top;">${label}</td><td style="padding:6px 0;font-size:14px;color:#003D30;">${esc(value)}</td></tr>` : '';
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f7fffb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f7fffb;"><tr><td align="center" style="padding:32px 20px;">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px;background-color:#ffffff;border-radius:16px;border:1px solid #e8f5f0;overflow:hidden;">
<tr><td style="background-color:#003D30;padding:22px 28px;">
<p style="margin:0;color:#A8EDD0;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">Ladders</p>
<h1 style="margin:6px 0 0;color:#ffffff;font-size:20px;font-weight:700;">New club request: ${esc(c.name)}</h1>
</td></tr>
<tr><td style="padding:22px 28px;">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%">
${row('Club', c.name)}${row('Page link', `${SITE.replace('https://', '')}/c/${c.slug}`)}${row('City', c.city)}${row('About', c.about)}${row('Asked by', requester)}
</table>
<p style="margin:22px 0 0;"><a href="${SITE}/admin" style="display:inline-block;background-color:#003D30;color:#E0F86E;font-size:14px;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:999px;">Review in admin</a></p>
<p style="margin:16px 0 0;font-size:13px;color:#5d7a71;">Approving it makes their club page public. They can set up events while it waits.</p>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  if (!rateLimit(req).ok) return res.status(429).json({ ok: false, error: 'Too many requests' });

  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ ok: false, error: 'Sign in first' });
    const { data: { user } = {}, error: authErr } = await supabase.auth.getUser(token);
    if (authErr || !user) return res.status(401).json({ ok: false, error: 'Sign in first' });

    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { data: c } = await supabase
      .from('communities')
      .select('id, name, slug, city, about')
      .eq('created_by', user.id)
      .eq('status', 'pending')
      .is('request_notified_at', null)
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!c) return res.status(200).json({ ok: true, sent: false });

    // Claim the notice first, so two calls can't both send it.
    const { data: claimed } = await supabase
      .from('communities')
      .update({ request_notified_at: new Date().toISOString() })
      .eq('id', c.id)
      .is('request_notified_at', null)
      .select('id');
    if (!claimed?.length) return res.status(200).json({ ok: true, sent: false });

    if (!RESEND_API_KEY) return res.status(200).json({ ok: true, sent: false });

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [NOTIFY_TO],
        reply_to: user.email || undefined,
        subject: `New club request: ${c.name}`,
        html: buildHtml(c, user.email)
      })
    });
    if (!response.ok) {
      // Let a retry send it.
      await supabase.from('communities').update({ request_notified_at: null }).eq('id', c.id);
      console.error('host-request email failed', response.status, await response.text().catch(() => ''));
      return res.status(502).json({ ok: false, error: 'Email failed' });
    }
    return res.status(200).json({ ok: true, sent: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, error: 'Internal server error' });
  }
}
