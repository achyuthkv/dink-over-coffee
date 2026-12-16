# Sending sign-in emails through Resend

Supabase sends the sign-up confirmation, password reset and email-change
emails for hosts (club organisers) and site organizers. By default it uses
its own test mail server, which allows only a couple of emails an hour and
sends from a Supabase address. Point it at Resend instead. These emails are
Playladder's (hosts sign in on playladder.in), so they come from
`play@playladder.in`. Dink Over Coffee's booking and shop emails keep
`play@dinkovercoffee.com`.

All of this is done in the dashboards; nothing in the code changes.

## 0. Resend and DNS: the playladder.in domain

1. Resend → Domains → Add domain → `playladder.in` (region: the same as
   dinkovercoffee.com).
2. Resend lists the DNS records to add. Add each one in GoDaddy → playladder.in
   → DNS, exactly as shown (usually a DKIM `TXT` at `resend._domainkey`, and an
   `MX` and an SPF `TXT` at `send`). They sit on subdomains, so they don't touch
   the site's `A` record or the mail forwarding below.
3. Optional, recommended: a DMARC `TXT` at `_dmarc` with
   `v=DMARC1; p=none;`.
4. Wait for Resend to show the domain as Verified, then deploy the code that
   sends from `play@playladder.in`. Until then Resend rejects those emails.

The existing `RESEND_API_KEY` works for both domains if it has "Full access"
or "Sending access" to all domains. A key limited to dinkovercoffee.com needs
replacing (in Vercel and in the Supabase SMTP password).

### connect@playladder.in → Gmail

People write to `connect@playladder.in`; it forwards to
`dinkovercoffee@gmail.com`. Resend only sends, so forwarding needs a mail
forwarder on the domain's root `MX`: GoDaddy's email forwarding for the
domain, or a free forwarder such as ImprovMX. Add the forwarder's `MX` (and
its SPF include) at `@`, and create the alias `connect` →
`dinkovercoffee@gmail.com`. Send a test from another account to check.

To reply as `connect@playladder.in` from Gmail: Gmail → Settings → Accounts →
"Send mail as" → add `connect@playladder.in`, using Resend's SMTP
(`smtp.resend.com`, port 465, user `resend`, password a Resend API key).

## 1. Supabase: custom SMTP

Supabase dashboard → Authentication → Emails → SMTP Settings → enable
custom SMTP:

| Field | Value |
|---|---|
| Sender email | `play@playladder.in` (any address on a domain verified in Resend) |
| Sender name | `Playladder` |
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
| Confirm signup | `Confirm your email for Playladder` | `confirmation.html` |
| Reset password | `Reset your Playladder password` | `recovery.html` |
| Change email address | `Confirm your new email` | `email_change.html` |
| Magic link | `Your Playladder sign-in link` | `magic_link.html` (not used today) |

The logo is `https://www.dinkovercoffee.com/email/playladder-lockup.png`: a PNG, because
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

`api/host-request.js` emails the team when someone asks for a club page,
from `play@playladder.in`. It uses the existing `RESEND_API_KEY`. It sends to
`dinkovercoffee@gmail.com`;
set `HOST_REQUEST_NOTIFY_EMAIL` in Vercel to send somewhere else.

## 5. Continue with Google (host sign-in)

The host sign-in screen (`/host`) can show Google's own "Continue with
Google" button. It runs on our page and hands Supabase a Google ID token
(`signInWithIdToken`), so Google's screen names Dink Over Coffee, never the
supabase.co address. Free on both sides. Signing in and signing up are the
same step: a new Google account becomes a new host account, already
confirmed. Someone who signed up with email and password and later uses
Google with the same address gets the same account.

**Google Cloud console** (console.cloud.google.com), in a project for the site:

1. APIs & Services → OAuth consent screen (Google Auth Platform → Branding):
   app name `Dink Over Coffee`, support email, logo optional, app domain
   `https://www.dinkovercoffee.com`, privacy policy
   `https://www.dinkovercoffee.com/privacy`, terms
   `https://www.dinkovercoffee.com/terms`. Audience: External. Scopes: the
   defaults only (`openid`, `email`, `profile`), so Google needs no review.
2. Audience → Publish app (move it out of Testing). In Testing only listed
   test users can sign in.
3. Clients → Create client → Web application. Authorized JavaScript origins:
   - `https://www.dinkovercoffee.com`
   - `https://dinkovercoffee.com`
   - `http://localhost:5173` (local development)

   No redirect URIs are needed. Copy the Client ID (ends in
   `.apps.googleusercontent.com`). The client secret isn't used.
4. Optional: Branding → verify the brand, to show the logo on Google's
   screen. Free; Google takes a few days.

**Supabase dashboard** → Authentication → Sign In / Providers → Google:
enable it and paste the Client ID into "Client IDs" (Authorized Client IDs).
Leave "Skip nonce checks" off. The secret field can stay empty.

**Vercel** → Project → Settings → Environment Variables: add
`VITE_GOOGLE_CLIENT_ID` with the Client ID (Production and Preview), then
redeploy. Without it the button doesn't show, and email sign-in works as
before. For local development put it in `frontend/.env.local`.

## Resend free tier

3,000 emails a month and 100 a day, one sending domain. Today's use, for a
sense of scale: booking confirmations run about 170 a month (busiest day
about 20), plus organizer broadcasts (one email per player), plus a handful
of host sign-ups, resets and club requests. Well inside the limit, so the
booking confirmations can stay on. If a broadcast to a full session pushes a
day past 100, Resend refuses the rest that day.
