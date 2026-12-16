// Writes the Supabase Auth email templates (Playladder-branded: the people
// with accounts are hosts, plus the club's own admins) in supabase/templates/ from the
// shared email layout. Run after changing either, then paste each file
// into Supabase (Authentication → Emails → Templates); see
// docs/auth-email-setup.md.
//
//   node scripts/build-auth-emails.mjs

import { writeFileSync } from 'node:fs';
import { brandEmail, paragraph, button, note } from '../api/_lib/emailLayout.js';

const LINK = '{{ .ConfirmationURL }}';
const fallback = `Button not working? Paste this into your browser:<br><a href="${LINK}" style="color:#00805F;word-break:break-all;">${LINK}</a>`;

const templates = {
  'confirmation.html': {
    hand: 'almost on court', eyebrow: 'Playladder', title: 'Confirm your email',
    preheader: 'One tap to finish setting up your Playladder account.',
    body: paragraph('Tap the button to confirm <strong>{{ .Email }}</strong> and finish setting up your Playladder account.')
      + button(LINK, 'Confirm email')
      + note(`The link works once. If you didn't sign up, ignore this email.<br><br>${fallback}`)
  },
  'recovery.html': {
    hand: 'happens to the best of us', eyebrow: 'Your account', title: 'Reset your password',
    preheader: 'Choose a new password for your Playladder account.',
    body: paragraph('Someone asked to reset the password for <strong>{{ .Email }}</strong>. Tap the button to choose a new one.')
      + button(LINK, 'Choose a new password')
      + note(`The link works once. If you didn't ask for this, ignore this email and your password stays the same.<br><br>${fallback}`)
  },
  'email_change.html': {
    hand: 'new address, same game', eyebrow: 'Your account', title: 'Confirm your new email',
    preheader: 'Confirm the change to your sign-in email.',
    body: paragraph('Tap the button to change your sign-in email from <strong>{{ .Email }}</strong> to <strong>{{ .NewEmail }}</strong>.')
      + button(LINK, 'Confirm new email')
      + note(`If you didn't ask for this, ignore this email and nothing changes.<br><br>${fallback}`)
  },
  'magic_link.html': {
    hand: "tap and you're in", eyebrow: 'Your account', title: 'Your sign-in link',
    preheader: 'Your one-tap sign-in link.',
    body: paragraph('Tap the button to sign in as <strong>{{ .Email }}</strong>.')
      + button(LINK, 'Sign in')
      + note(`The link works once. If you didn't ask for it, ignore this email.<br><br>${fallback}`)
  }
};

for (const [file, t] of Object.entries(templates)) {
  writeFileSync(new URL(`../supabase/templates/${file}`, import.meta.url), brandEmail({ ...t, brand: 'playladder' }));
  console.log('wrote supabase/templates/' + file);
}
