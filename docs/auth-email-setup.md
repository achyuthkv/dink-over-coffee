# Organizer sign-in emails through Resend

Only organizers have accounts on this site (they sign in at `/admin`).
Supabase sends their password reset and email-change emails. Its own mail
server allows only a couple an hour, so point it at Resend.

Playladder is a separate site with its own Supabase project and its own
email setup, in its own repo.

## 1. Supabase: custom SMTP

Authentication → Emails → SMTP Settings:

| Field | Value |
|---|---|
| Sender email | `play@dinkovercoffee.com` |
| Sender name | `Dink Over Coffee` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | a Resend API key ("Sending access" is enough) |

## 2. Supabase: templates

Authentication → Emails → Templates: paste the HTML from
`supabase/templates/`. They come from `api/_lib/emailLayout.js`; after
changing it, run `node scripts/build-auth-emails.mjs` and paste again.

| Template | Subject | File |
|---|---|---|
| Confirm signup | `Confirm your email` | `confirmation.html` |
| Reset password | `Reset your password` | `recovery.html` |
| Change email address | `Confirm your new email` | `email_change.html` |
| Magic link | `Your sign-in link` | `magic_link.html` |

## 3. Supabase: addresses and sign-ups

Authentication → URL Configuration:

- Site URL: `https://www.dinkovercoffee.com`
- Redirect URLs: `https://www.dinkovercoffee.com/**` and `https://dinkovercoffee.com/**`

Nobody needs to create an account here any more, so new sign-ups and the
Google provider can be turned off (Authentication → Sign In / Providers).
