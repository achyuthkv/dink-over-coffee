import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { isBiometricEnabled, isBiometricAvailable, verifyBiometric } from '../lib/webauthnLock.js'
import Logo from '../components/Logo.jsx'

// Shared by the organizer dashboard (area 'admin') and the host app
// ('host'). Someone who only signs in with Google has no password to
// unlock with, so they get "sign out" as the fallback instead.
export default function LockScreen({ onUnlock, area = 'admin' }) {
  const [email, setEmail] = useState('')
  const [hasPassword, setHasPassword] = useState(true)
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [biometricReady, setBiometricReady] = useState(false)
  const [showPasswordForm, setShowPasswordForm] = useState(false)

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setEmail(data?.user?.email || '')
      const providers = data?.user?.app_metadata?.providers
      setHasPassword(!Array.isArray(providers) || providers.includes('email'))
    })
    ;(async () => {
      const available = isBiometricEnabled(area) && await isBiometricAvailable()
      setBiometricReady(available)
      if (!available) setShowPasswordForm(true)
    })()
  }, [area])

  async function handleBiometric() {
    setError(null); setLoading(true)
    try {
      await verifyBiometric()
      onUnlock()
    } catch {
      setError('Biometric unlock failed or was cancelled')
    } finally {
      setLoading(false)
    }
  }

  async function handlePassword(e) {
    e.preventDefault()
    setError(null); setLoading(true)
    const { data: { session: before } } = await supabase.auth.getSession()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) setError(error.message)
    else {
      // Signing in again starts a new login; end the one it replaces, so
      // each unlock doesn't leave another live login behind.
      if (before?.access_token) endLogin(before.access_token)
      onUnlock()
    }
    setLoading(false)
  }

  return (
    <div className="fixed inset-0 z-[100] bg-bg flex items-center justify-center p-5">
      <div className="w-full max-w-sm bg-surface rounded-3xl p-6 shadow-lg space-y-4 text-center">
        <Logo className="h-12 w-auto mx-auto" />
        <div>
          <h1 className="text-primary font-bold text-lg">Session locked</h1>
          <p className="text-sm text-muted mt-1">{email ? `Signed in as ${email}` : 'Verify it’s you to continue'}</p>
        </div>

        {biometricReady && !showPasswordForm && (
          <div className="space-y-3">
            <button onClick={handleBiometric} disabled={loading} className="btn-primary w-full">
              {loading ? 'Verifying…' : 'Unlock with Face ID / Touch ID'}
            </button>
            {error && <p className="text-xs text-error">{error}</p>}
            <button type="button" onClick={() => { setShowPasswordForm(true); setError(null) }} className="w-full text-center text-xs text-muted">
              {hasPassword ? 'Use password instead' : 'Other options'}
            </button>
          </div>
        )}

        {showPasswordForm && !hasPassword && (
          <div className="space-y-3">
            <p className="text-sm text-muted">You sign in with Google, so there's no password to unlock with. Sign out and sign in again with Google instead.</p>
            <button type="button" onClick={() => supabase.auth.signOut()} className="btn-primary w-full">Sign out</button>
            {biometricReady && (
              <button type="button" onClick={() => { setShowPasswordForm(false); setError(null) }} className="w-full text-center text-xs text-muted">
                Use Face ID / Touch ID instead
              </button>
            )}
          </div>
        )}

        {showPasswordForm && hasPassword && (
          <form onSubmit={handlePassword} className="space-y-3 text-left">
            <div>
              <label className="text-xs font-semibold text-primary">Email</label>
              <input type="email" className="input mt-1" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-primary">Password</label>
              <input type="password" className="input mt-1" value={password} onChange={e => setPassword(e.target.value)} required autoFocus />
            </div>
            {error && <p className="text-xs text-error">{error}</p>}
            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Unlocking…' : 'Unlock'}
            </button>
            {biometricReady && (
              <button type="button" onClick={() => { setShowPasswordForm(false); setError(null) }} className="w-full text-center text-xs text-muted">
                Use Face ID / Touch ID instead
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  )
}

// Ends one login on the server (its refresh tokens stop working), leaving
// the browser's current login alone. Best effort: if the old token has
// already expired, the hourly clean-up (migration 0024) removes it later.
function endLogin(accessToken) {
  fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/logout?scope=local`, {
    method: 'POST',
    headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${accessToken}` }
  }).catch(() => {})
}
