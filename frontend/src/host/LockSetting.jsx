import { useEffect, useState } from 'react'
import { isBiometricAvailable, registerBiometric, disableBiometric } from '../lib/webauthnLock.js'
import { Section, Toggle } from './ui.jsx'

export const HOST_LOCK_MINUTES = 5

// Face ID / fingerprint lock for the host app, set per phone. Off by
// default: when on, the app locks once it's been in the background for a
// few minutes, and opens again with Face ID, Touch ID or the phone's
// fingerprint.
export default function LockSetting({ email, on, onChange }) {
  const [available, setAvailable] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  useEffect(() => { isBiometricAvailable().then(setAvailable) }, [])

  async function toggle(next) {
    setError(null)
    if (!next) { disableBiometric('host'); onChange(false); return }
    setBusy(true)
    try { await registerBiometric(email, 'host'); onChange(true) }
    catch (e) { setError(e?.name === 'NotAllowedError' ? 'Face ID or fingerprint was cancelled.' : (e?.message || 'Could not set it up on this phone.')) }
    setBusy(false)
  }

  return (
    <Section title="This phone">
      <Toggle checked={on} disabled={!available || busy} onChange={toggle} label="Lock with Face ID or fingerprint"
        hint={available === false
          ? "This browser or phone can't use Face ID or a fingerprint."
          : `Locks the host app when you come back after ${HOST_LOCK_MINUTES} minutes away, so someone picking up your phone can't change scores. Only for this phone.`} />
      {error && <p role="alert" className="mt-2 text-sm text-error">{error}</p>}
    </Section>
  )
}
