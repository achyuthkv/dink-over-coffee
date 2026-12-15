import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { useAppLock } from '../lib/useAppLock.js'
import Login from './Login.jsx'
import Dashboard from './Dashboard.jsx'
import LockScreen from './LockScreen.jsx'

export default function AdminLayout() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })
    return () => subscription.unsubscribe()
  }, [])

  // Old referee logins (from the retired tournament module) are real
  // Supabase sessions too, but /admin is organizer-only. The role lives in
  // the session's JWT (app_metadata, not user-editable), so this is a plain
  // read, no extra query needed.
  const role = session?.user?.app_metadata?.role
  const isReferee = role === 'referee'
  // Community hosts sign in with ordinary accounts; their screens are /host.
  const isOrganizer = role === 'admin'

  const { locked, unlock } = useAppLock({
    enabled: !!session && isOrganizer,
    onForceSignOut: () => supabase.auth.signOut()
  })

  if (loading) return <div className="min-h-screen bg-pattern flex items-center justify-center text-primary">Loading…</div>
  if (!session) return <Login />
  if (isReferee) {
    return (
      <div className="min-h-screen bg-pattern flex items-center justify-center p-5">
        <div className="w-full max-w-sm bg-surface rounded-3xl p-6 shadow-sm text-center space-y-3">
          <h1 className="text-primary font-bold text-lg">This login can&apos;t open the dashboard</h1>
          <p className="text-sm text-muted">It was a referee account for the old tournament module, which has been retired. Sign in with an organizer account instead.</p>
          <button onClick={() => supabase.auth.signOut()} className="text-sm text-secondary font-medium">Sign out</button>
        </div>
      </div>
    )
  }
  if (!isOrganizer) {
    return (
      <div className="min-h-screen bg-pattern flex items-center justify-center p-5">
        <div className="w-full max-w-sm bg-surface rounded-3xl p-6 shadow-sm text-center space-y-3">
          <h1 className="text-primary font-bold text-lg">This is the organizer dashboard</h1>
          <p className="text-sm text-muted">Running ladders for your own community? Your screens are on the host page.</p>
          <a href="/host" className="btn-primary inline-flex w-full justify-center">Go to host page</a>
          <button onClick={() => supabase.auth.signOut()} className="text-sm text-secondary font-medium">Sign out</button>
        </div>
      </div>
    )
  }
  return (
    <>
      <Dashboard />
      {locked && <LockScreen onUnlock={unlock} />}
    </>
  )
}
