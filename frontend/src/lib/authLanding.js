// Sign-up and invite emails should open /host, and password reset emails
// /admin/reset. Supabase only honours a redirect it has on its allowed
// list; anything else (for example dinkovercoffee.com without www) falls
// back to the site's home page. This runs before the app and the Supabase
// client load, and moves such a landing to the right page with the token
// still in the address, so the link works either way.

export function authLandingPath({ pathname, search, hash }) {
  if (pathname.startsWith('/host') || pathname.startsWith('/admin')) return null
  const h = new URLSearchParams(hash.replace(/^#/, ''))
  const q = new URLSearchParams(search)
  const fromAuth = h.has('access_token') || h.has('error_code') || q.has('error_code') || (q.has('code') && q.has('type'))
  if (!fromAuth) return null
  return (h.get('type') || q.get('type')) === 'recovery' ? '/admin/reset' : '/host'
}

// An expired or already-used link comes back with an error in the address.
// Kept for the sign-in screen to explain, since the Supabase client clears it.
export const LINK_ERROR_KEY = 'auth-link-error'
export function authLinkError({ search, hash }) {
  const h = new URLSearchParams(hash.replace(/^#/, ''))
  const q = new URLSearchParams(search)
  return h.get('error_code') || q.get('error_code') || null
}

if (typeof window !== 'undefined') {
  const err = authLinkError(window.location)
  try { if (err && !window.location.pathname.startsWith('/admin')) sessionStorage.setItem(LINK_ERROR_KEY, err) } catch { /* private mode */ }
  const to = authLandingPath(window.location)
  if (to) window.history.replaceState(null, '', to + window.location.search + window.location.hash)
}
