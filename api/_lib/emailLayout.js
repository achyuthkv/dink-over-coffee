// The site's look, for email: cream page, the lime top bar with the mark,
// a forest panel with a heavy uppercase headline and a handwritten aside,
// a cream card for the message, a forest pill button with lime text, and
// the forest footer. Tables and inline styles, since email clients ignore
// most CSS; Lexend and Caveat load where the client allows web fonts
// (Apple Mail, iOS) and fall back to system fonts elsewhere (Gmail).
//
// Used by api/host-request.js, and by scripts/build-auth-emails.mjs to
// write the Supabase Auth templates in supabase/templates/.

const C = {
  cream: '#F3EEDF', surface: '#FBF8EF', forest: '#003D30', lime: '#DDF870',
  mint: '#A8EDD0', muted: '#3C5A50', border: '#CED3BE', onBlockMuted: '#DCE9E2'
};
const SANS = "Lexend,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const HAND = "Caveat,'Comic Sans MS',cursive";
export const SITE = 'https://www.dinkovercoffee.com';
export const PLAYLADDER = 'https://playladder.in';
// Playladder's own addresses: people write to connect@ (forwarded to the
// team's inbox), and Playladder emails are sent from play@. playladder.in
// must be a verified domain in Resend (docs/auth-email-setup.md).
export const PLAYLADDER_EMAIL = 'connect@playladder.in'
export const PLAYLADDER_FROM = 'Playladder <play@playladder.in>'

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function button(href, label) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 0;"><tr><td style="background-color:${C.forest};border-radius:999px;">
<a href="${href}" style="display:inline-block;padding:16px 30px;font-family:${SANS};font-size:14px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:${C.lime};text-decoration:none;border-radius:999px;">${label}</a>
</td></tr></table>`;
}

export function paragraph(html) {
  return `<p style="margin:0 0 14px;font-family:${SANS};font-size:16px;line-height:1.6;color:${C.forest};">${html}</p>`;
}

export function note(html) {
  return `<p style="margin:22px 0 0;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted};">${html}</p>`;
}

// Label and value rows, for details such as a club request.
export function details(rows) {
  const tr = rows.filter(([, v]) => v).map(([label, value]) => `<tr>
<td style="padding:8px 14px 8px 0;font-family:${SANS};font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${C.muted};vertical-align:top;white-space:nowrap;">${label}</td>
<td style="padding:8px 0;font-family:${SANS};font-size:15px;line-height:1.5;color:${C.forest};">${value}</td></tr>`).join('');
  return `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-top:1.5px solid ${C.border};border-bottom:1.5px solid ${C.border};margin:6px 0 0;">${tr}</table>`;
}

// brand 'playladder': the Playladder lockup on a cream bar and its own footer,
// for emails to hosts (sign-in emails). Everything else stays the same.
export function brandEmail({ eyebrow, title, hand, body, preheader = '', brand = 'doc' }) {
  const pl = brand === 'playladder';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only">
<link href="https://fonts.googleapis.com/css2?family=Lexend:wght@400;700;800;900&family=Caveat:wght@700&display=swap" rel="stylesheet">
<title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:${C.cream};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:${C.cream};"><tr><td align="center" style="padding:28px 14px 36px;">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:560px;">

<tr><td style="border-radius:28px;overflow:hidden;background-color:${pl ? C.cream : C.forest};">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%">
${pl ? `<tr><td style="background-color:${C.cream};padding:14px 22px;border-radius:28px 28px 0 0;">
<a href="${PLAYLADDER}" style="text-decoration:none;"><img src="${SITE}/email/playladder-lockup.png" alt="Playladder" width="194" height="48" style="display:block;border:0;" /></a>
</td></tr>` : `<tr><td style="background-color:${C.lime};padding:12px 24px;border-radius:28px 28px 0 0;">
<a href="${SITE}" style="text-decoration:none;"><img src="${SITE}/email/mark.png" alt="Dink Over Coffee" width="61" height="44" style="display:block;border:0;" /></a>
</td></tr>`}
<tr><td style="padding:30px 28px 34px;${pl ? `background-color:${C.forest};border-radius:28px;` : ''}">
${hand ? `<p style="margin:0 0 4px;font-family:${HAND};font-size:28px;font-weight:700;line-height:1.1;color:${C.lime};">${hand}</p>` : ''}
${eyebrow ? `<p style="margin:0 0 8px;font-family:${SANS};font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${C.mint};">${eyebrow}</p>` : ''}
<h1 style="margin:0;font-family:${SANS};font-size:32px;font-weight:900;line-height:1.05;letter-spacing:-0.3px;text-transform:uppercase;color:${C.cream};">${title}</h1>
</td></tr>
</table>
</td></tr>

<tr><td style="height:14px;line-height:14px;font-size:0;">&nbsp;</td></tr>

<tr><td style="background-color:${C.surface};border:1.5px solid ${C.border};border-radius:28px;padding:28px 28px 30px;">
${body}
</td></tr>

<tr><td style="height:14px;line-height:14px;font-size:0;">&nbsp;</td></tr>

<tr><td style="background-color:${C.forest};border-radius:28px;padding:26px 28px;">
${pl ? `<p style="margin:0;font-family:${SANS};font-size:26px;font-weight:900;line-height:1;letter-spacing:-0.5px;color:${C.cream};">Playladder</p>
<p style="margin:16px 0 0;font-family:${SANS};font-size:13px;line-height:1.7;color:${C.onBlockMuted};">
<a href="${PLAYLADDER}" style="color:${C.mint};text-decoration:underline;">playladder.in</a> &nbsp;&middot;&nbsp; <a href="mailto:${PLAYLADDER_EMAIL}" style="color:${C.mint};text-decoration:underline;">${PLAYLADDER_EMAIL}</a>
</p>
<p style="margin:10px 0 0;font-family:${SANS};font-size:11px;line-height:1.6;color:${C.onBlockMuted};">Playladder is a product of Daari Tech &amp; Lifestyle LLP.</p>
` : `<p style="margin:0;font-family:${SANS};font-size:26px;font-weight:900;line-height:1;color:${C.cream};">Dink&middot;Over&middot;Coffee</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:14px 0 0;"><tr><td style="background-color:${C.lime};border-radius:6px;padding:7px 12px;font-family:${SANS};font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:${C.forest};">Play. Connect. Belong.</td></tr></table>
<p style="margin:16px 0 0;font-family:${SANS};font-size:13px;line-height:1.7;color:${C.onBlockMuted};">
<a href="${SITE}" style="color:${C.mint};text-decoration:underline;">dinkovercoffee.com</a> &nbsp;&middot;&nbsp; <a href="mailto:connect@dinkovercoffee.com" style="color:${C.mint};text-decoration:underline;">connect@dinkovercoffee.com</a>
</p>
<p style="margin:10px 0 0;font-family:${SANS};font-size:11px;line-height:1.6;color:${C.onBlockMuted};">Dink Over Coffee and Playladder are run by Daari Tech &amp; Lifestyle LLP.</p>
`}
</td></tr>

</table>
</td></tr></table>
</body>
</html>
`;
}
