# Sending sign-in emails through Resend

Supabase sends the sign-up confirmation, password reset and email-change
emails for hosts (club organisers) and site organizers. By default it uses
its own test mail server, which allows only a couple of emails an hour and
sends from a Supabase address. Point it at Resend instead: same domain and
sender as the booking emails.

All of this is done in the dashboards; nothing in the code changes.

## 1. Supabase: custom SMTP

Supabase dashboard → Authentication → Emails → SMTP Settings → enable
custom SMTP:

| Field | Value |
|---|---|
| Sender email | `play@dinkovercoffee.com` (any address on the domain verified in Resend) |
| Sender name | `Dink Over Coffee` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | a Resend API key (Resend → API Keys; a key with "Sending access" only is enough) |

After saving, Authentication → Rate Limits shows "Rate limit for sending
emails". 30 an hour is plenty for host sign-ups.

## 2. Supabase: email templates

Authentication → Emails → Templates. For each one, set the subject and paste
the HTML from `supabase/templates/`. They are built from the shared email layout in `api/_lib/emailLayout.js`; after changing it, run `node scripts/build-auth-emails.mjs` and paste them in again.

| Template | Subject | File |
|---|---|---|
| Confirm signup | `Confirm your email for Ladders` | `confirmation.html` |
| Reset password | `Reset your Dink Over Coffee password` | `recovery.html` |
| Change email address | `Confirm your new email` | `email_change.html` |
| Magic link | `Your Dink Over Coffee sign-in link` | `magic_link.html` (not used today) |

The logo is `https://www.dinkovercoffee.com/email/mark.png`: a PNG, because
Gmail doesn't show SVG images.

## 3. Supabase: redirect URLs

Authentication → URL Configuration:

- Site URL: `https://www.dinkovercoffee.com`
- Redirect URLs: `https://www.dinkovercoffee.com/**` and `https://dinkovercoffee.com/**`

Without the second one, links from sign-ups made on `dinkovercoffee.com`
(no www) fall back to the home page. The site now moves such landings to
`/host` (see `frontend/src/lib/authLanding.js`), but allowing both keeps the
link going straight to the right page.

## 4. Vercel: new club request notice

`api/host-request.js` emails the team when someone asks for a club page. It
uses the existing `RESEND_API_KEY`. It sends to `dinkovercoffee@gmail.com`;
set `HOST_REQUEST_NOTIFY_EMAIL` in Vercel to send somewhere else.

## Resend free tier

3,000 emails a month and 100 a day, one sending domain. Today's use, for a
sense of scale: booking confirmations run about 170 a month (busiest day
about 20), plus organizer broadcasts (one email per player), plus a handful
of host sign-ups, resets and club requests. Well inside the limit, so the
booking confirmations can stay on. If a broadcast to a full session pushes a
day past 100, Resend refuses the rest that day.
