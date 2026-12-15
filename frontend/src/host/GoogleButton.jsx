import { useEffect, useRef, useState } from 'react'
import { supabase } from '../supabase.js'
import { GOOGLE_CLIENT_ID, loadGoogle, makeNonce } from '../lib/googleSignIn.js'

// Google's own "Continue with Google" button. Signing in and signing up are
// the same step: a first-time Google account gets a new host account.
// Renders nothing unless VITE_GOOGLE_CLIENT_ID is set.
export default function GoogleButton({ onError }) {
  const box = useRef(null)
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const report = useRef(onError)
  report.current = onError

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return
    let gone = false
    ;(async () => {
      try {
        const [google, nonce] = await Promise.all([loadGoogle(), makeNonce()])
        if (gone || !box.current) return
        google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          nonce: nonce.hashed,
          use_fedcm_for_button: true,
          callback: async ({ credential }) => {
            setBusy(true)
            const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: credential, nonce: nonce.raw })
            setBusy(false)
            // On success HostApp's auth listener moves on to the host home.
            if (error) report.current?.(error.message)
          }
        })
        google.accounts.id.renderButton(box.current, {
          type: 'standard', theme: 'outline', size: 'large', shape: 'pill',
          text: 'continue_with', logo_alignment: 'center',
          width: Math.min(400, Math.max(200, Math.round(box.current.getBoundingClientRect().width)))
        })
        setReady(true)
      } catch (e) {
        if (!gone) report.current?.(e.message)
      }
    })()
    return () => { gone = true }
  }, [])

  if (!GOOGLE_CLIENT_ID) return null
  return (
    <div>
      <div ref={box} className={`flex min-h-[44px] justify-center ${busy ? 'pointer-events-none opacity-50' : ''}`} aria-busy={busy} />
      {!ready && <p className="text-center text-xs text-muted">Loading Google sign-in…</p>}
      {busy && <p role="status" className="mt-2 text-center text-sm text-muted">Signing you in…</p>}
      <div className="mt-4 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        <span className="text-xs font-bold uppercase tracking-[0.12em] text-muted">or with email</span>
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  )
}
