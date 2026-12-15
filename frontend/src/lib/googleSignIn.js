// "Continue with Google" through Google's own button (Google Identity
// Services) on our page. Google hands the page an ID token, and Supabase
// signs the person in with it (signInWithIdToken). No redirect through
// supabase.co, so Google's consent screen shows our app name and domain.
//
// Off unless VITE_GOOGLE_CLIENT_ID is set (see docs/auth-email-setup.md).

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

const SRC = 'https://accounts.google.com/gsi/client'
let loading = null

export function loadGoogle() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'))
  if (window.google?.accounts?.id) return Promise.resolve(window.google)
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = SRC
      s.async = true
      s.onload = () => (window.google?.accounts?.id ? resolve(window.google) : reject(new Error('Google sign-in did not load')))
      s.onerror = () => { loading = null; reject(new Error('Google sign-in could not load. Check your connection or ad blocker.')) }
      document.head.appendChild(s)
    })
  }
  return loading
}

// A one-time value tying Google's token to this sign-in attempt. Google
// gets its SHA-256 (hex); Supabase gets the raw value and checks the hash.
export async function makeNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const raw = btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, '')
  return { raw, hashed: await sha256Hex(raw) }
}

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}
