import supabase from './_lib/supabase.js';
import { rateLimit } from './_lib/rateLimit.js';
import { brandEmail, details, button, note, esc, SITE, PLAYLADDER } from './_lib/emailLayout.js';

// Emails the Dink Over Coffee team when someone asks for a club page.
// Called by the host app right after request_community succeeds, with the
// requester's own session token. Only that person's newest pending
// request is announced, and only once (request_notified_at).

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const FROM_EMAIL = 'Dink Over Coffee <play@dinkovercoffee.com>';
const NOTIFY_TO = process.env.HOST_REQUEST_NOTIFY_EMAIL || 'dinkovercoffee@gmail.com';

function buildHtml(c, requester) {
  return brandEmail({
    hand: 'a new club wants in',
    eyebrow: 'Playladder',
    title: `New club request: ${esc(c.name)}`,
    preheader: `${esc(c.name)} asked for a club page.`,
    body: details([
      ['Club', esc(c.name)],
      ['Page link', esc(`${PLAYLADDER.replace('https://', '')}/c/${c.slug}`)],
      ['City', esc(c.city)],
      ['About', esc(c.about)],
      ['Asked by', esc(requester)]
    ])
      + button(`${SITE}/admin`, 'Review in admin')
      + note('Approving it makes their club page public. They can set up events while it waits. Reply to this email to write to them.')
  });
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
