import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, Navigate } from 'react-router-dom'
import { supabase } from '../supabase.js'
import { slugify, slugError, communityUrl } from '../lib/communities.js'
import { FORMATS } from '../lib/formats.js'
import { fmtEventDate } from '../components/ladder/parts.jsx'
import { HostShell, Field, Notice, CopyButton } from './ui.jsx'
import HostEvent from './HostEvent.jsx'
import ClubSettings from './ClubSettings.jsx'
import { LINK_ERROR_KEY } from '../lib/authLanding.js'
import GoogleButton from './GoogleButton.jsx'
import LockScreen from '../admin/LockScreen.jsx'
import { HOST_LOCK_MINUTES } from './LockSetting.jsx'
import { useAppLock } from '../lib/useAppLock.js'
import { isBiometricEnabled } from '../lib/webauthnLock.js'
import { useLaddersTab } from '../components/LaddersLogo.jsx'

// /host: where other communities run their ladders. Anyone can make an
// account and ask for a community; it stays pending (private) until a
// Dink Over Coffee organizer approves it.
export default function HostApp() {
  const [session, setSession] = useState(undefined)
  useLaddersTab('Playladder · Host')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => subscription.unsubscribe()
  }, [])

  if (session === undefined) return <HostShell><p className="text-center text-sm text-muted">Loading…</p></HostShell>
  if (!session) return <HostAuth />
  return <LockedHostHome session={session} />
}

// The optional Face ID lock (turned on per phone in Club settings). No
// idle lock: on match day the phone sits untouched between games.
function LockedHostHome({ session }) {
  const [lockOn, setLockOn] = useState(() => isBiometricEnabled('host'))
  const { locked, unlock } = useAppLock({ enabled: lockOn, idleMinutes: null, backgroundMinutes: HOST_LOCK_MINUTES, forceSignOutHours: null })
  return (
    <>
      <HostHome session={session} lock={{ on: lockOn, set: setLockOn }} />
      {locked && <LockScreen area="host" onUnlock={unlock} />}
    </>
  )
}

// ── Sign in / create account ───────────────────────────────────────────
function HostAuth() {
  // /host?start=1 (the Get started buttons) opens on Create account.
  const [mode, setMode] = useState(() => new URLSearchParams(window.location.search).has('start') ? 'signup' : 'signin') // signin | signup | reset
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(() => {
    try {
      const code = sessionStorage.getItem(LINK_ERROR_KEY)
      sessionStorage.removeItem(LINK_ERROR_KEY)
      return code ? 'That email link has expired or was already used. If you confirmed already, sign in below. Otherwise create the account again for a fresh link.' : null
    } catch { return null }
  })
  const [sent, setSent] = useState(null)

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError(null)
    const redirect = `${window.location.origin}/host`
    let res
    if (mode === 'signin') res = await supabase.auth.signInWithPassword({ email, password })
    else if (mode === 'signup') {
      res = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirect } })
      if (!res.error && !res.data.session) setSent('We sent a confirmation link to your email. Open it to finish signing up.')
    } else {
      res = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/admin/reset` })
      if (!res.error) setSent('We sent a link to reset your password.')
    }
    if (res.error) setError(res.error.message)
    setBusy(false)
  }

  return (
    <HostShell>
      <div className="mx-auto max-w-md">
        <p className="eyebrow text-secondary">For clubs and groups</p>
        <h1 className="heading-lg mt-1 text-primary">Run your ladder here</h1>
        <p className="mt-3 text-[15px] text-muted">
          Singles, doubles, rotating partners, Americano and King of the Court. Fixtures fitted to your courts and time,
          live scores on a public page, a sign-up link for players, and a DUPR upload file when you need one.
        </p>

        {sent ? (
          <div className="card mt-6 text-center">
            <p className="text-[15px] text-primary">{sent}</p>
            <button className="mt-3 text-sm font-bold text-secondary underline underline-offset-4" onClick={() => { setSent(null); setMode('signin') }}>Back to sign in</button>
          </div>
        ) : (
          <form onSubmit={submit} className="card mt-6 space-y-4">
            <div role="tablist" className="grid grid-cols-2 gap-2">
              {[['signin', 'Sign in'], ['signup', 'Create account']].map(([m, l]) => (
                <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => { setMode(m); setError(null) }}
                  className={`min-h-[44px] rounded-full text-sm font-bold ${mode === m ? 'bg-interactive text-inverse' : 'border-[1.5px] border-border text-primary'}`}>{l}</button>
              ))}
            </div>
            {mode !== 'reset' && <GoogleButton onError={setError} />}
            <Field label="Email"><input type="email" required autoComplete="email" className="input" value={email} onChange={e => setEmail(e.target.value)} /></Field>
            {mode !== 'reset' && (
              <Field label="Password" hint={mode === 'signup' ? 'At least 8 characters' : null}>
                <input type="password" required minLength={mode === 'signup' ? 8 : undefined} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} className="input" value={password} onChange={e => setPassword(e.target.value)} />
              </Field>
            )}
            {error && <p role="alert" className="text-sm text-error">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? 'One moment…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
            </button>
            <button type="button" className="w-full text-center text-sm text-muted" onClick={() => { setMode(mode === 'reset' ? 'signin' : 'reset'); setError(null) }}>
              {mode === 'reset' ? 'Back to sign in' : 'Forgot password?'}
            </button>
          </form>
        )}
      </div>
    </HostShell>
  )
}

// ── After sign-in: pick / request a community ──────────────────────────
// Where you are lives in the URL, so a reload, the back button or a shared
// link lands on the same screen:
//   /host                    → your last club (or the first)
//   /host/new                → request a community ("new" is a reserved slug)
//   /host/:slug              → the club's events
//   /host/:slug/settings     → club settings
//   /host/:slug/:eventId     → one event
const LAST_CLUB_KEY = 'doc_host_last_club'
function hostPath(pathname) {
  const [slug = null, sub = null] = pathname.replace(/^\/host\/?/, '').split('/').filter(Boolean)
  return { slug, sub }
}

function HostHome({ session, lock }) {
  const isOrganizer = session.user.app_metadata?.role === 'admin'
  const [communities, setCommunities] = useState(null)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { slug, sub } = hostPath(pathname)

  const load = useCallback(async () => {
    // Joins any club that invited this email as an organiser.
    await supabase.rpc('claim_community_invites').then(() => {}, () => {})
    let list
    if (isOrganizer) {
      const { data } = await supabase.from('communities').select('*').order('name')
      list = data || []
    } else {
      const { data } = await supabase.from('community_hosts').select('role, communities(*)').eq('user_id', session.user.id)
      list = (data || []).map(r => ({ ...r.communities, myRole: r.role })).filter(c => c.id)
    }
    setCommunities(list)
    return list
  }, [isOrganizer, session.user.id])
  useEffect(() => { load() }, [load])

  const signOut = () => supabase.auth.signOut()

  if (communities === null) return <HostShell onSignOut={signOut}><p className="text-center text-sm text-muted">Loading…</p></HostShell>
  if (slug === 'new' || communities.length === 0) {
    return <RequestCommunity onSignOut={signOut} onCancel={communities.length ? () => navigate(-1) : null}
      onDone={async (id) => { const list = await load(); const c = list.find(x => x.id === id); navigate(c ? `/host/${c.slug}` : '/host', { replace: true }) }} />
  }
  const active = communities.find(c => c.slug === slug)
  if (!active) {
    // /host, or a club you're not part of: go to the last club you used.
    let last = null
    try { last = localStorage.getItem(LAST_CLUB_KEY) } catch { /* private mode */ }
    const to = communities.find(c => c.slug === last) || communities[0]
    return <Navigate to={`/host/${to.slug}`} replace />
  }
  try { localStorage.setItem(LAST_CLUB_KEY, active.slug) } catch { /* private mode */ }
  return (
    <CommunityHome
      key={active.id}
      community={active}
      communities={communities}
      sub={sub}
      onSwitch={(id) => navigate(`/host/${communities.find(c => c.id === id)?.slug}`)}
      onRequestAnother={isOrganizer ? null : () => navigate('/host/new')}
      onChanged={load}
      onSignOut={signOut}
      userId={session.user.id}
      email={session.user.email}
      isOrganizer={isOrganizer}
      lock={lock}
    />
  )
}

// Lets the Dink Over Coffee team know a club is waiting for approval.
// Best effort: the request is saved either way.
async function notifyTeam() {
  try {
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (token) fetch('/api/host-request', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }).catch(() => {})
  } catch { /* ignore */ }
}

function RequestCommunity({ onDone, onCancel, onSignOut }) {
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [city, setCity] = useState('')
  const [about, setAbout] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const link = slugTouched ? slug : slugify(name)
  const linkError = link ? slugError(link) : null

  async function submit(e) {
    e.preventDefault()
    if (linkError) { setError(linkError); return }
    setBusy(true); setError(null)
    const { data, error } = await supabase.rpc('request_community', { p_name: name, p_slug: link, p_city: city, p_about: about })
    setBusy(false)
    if (error) { setError(error.message); return }
    notifyTeam()
    onDone(data)
  }

  return (
    <HostShell onSignOut={onSignOut} onBack={onCancel}>
      <div className="mx-auto max-w-md">
        <h1 className="heading-lg text-primary">Set up your community</h1>
        <p className="mt-3 text-[15px] text-muted">
          You can start setting up events straight away. Your public page goes live once we approve the community, usually within a day.
        </p>
        <form onSubmit={submit} className="card mt-6 space-y-4">
          <Field label="Community name"><input required maxLength={60} className="input" value={name} onChange={e => setName(e.target.value)} placeholder="Smash Club" /></Field>
          <Field label="Your page link" hint={link ? `${window.location.host}/c/${link}` : 'Letters, numbers and hyphens'}>
            <input required className="input" value={link} onChange={e => { setSlugTouched(true); setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')) }} placeholder="smash-club" />
          </Field>
          <Field label="City"><input maxLength={60} className="input" value={city} onChange={e => setCity(e.target.value)} /></Field>
          <Field label="About" hint="One or two lines for your public page"><textarea maxLength={400} rows={3} className="input" value={about} onChange={e => setAbout(e.target.value)} /></Field>
          {error && <p role="alert" className="text-sm text-error">{error}</p>}
          <button type="submit" disabled={busy || !name.trim()} className="btn-primary w-full">{busy ? 'Sending…' : 'Request community'}</button>
        </form>
      </div>
    </HostShell>
  )
}

const STATUS_NOTE = {
  pending: { kind: 'info', text: 'Waiting for approval. You can set up events now; nothing is public until the community is approved.' },
  suspended: { kind: 'error', text: 'This community is suspended, so its pages are hidden. Contact Dink Over Coffee to sort it out.' }
}

function CommunityHome({ community: c, communities, sub, onSwitch, onRequestAnother, onChanged, onSignOut, userId, email, isOrganizer, lock }) {
  const [events, setEvents] = useState(null)
  const navigate = useNavigate()
  const home = `/host/${c.slug}`
  const settings = sub === 'settings'
  const openId = sub && sub !== 'settings' ? sub : null

  const loadEvents = useCallback(async () => {
    const { data } = await supabase.from('ladder_events').select('*, ladder_players(count)').eq('community_id', c.id)
      .order('event_date', { ascending: false, nullsFirst: true }).order('created_at', { ascending: false })
    setEvents(data || [])
  }, [c.id])
  useEffect(() => { loadEvents() }, [loadEvents])
  // Coming back to the list (back button or Back), refresh it.
  useEffect(() => { if (!sub) loadEvents() }, [sub, loadEvents])

  const setOpenId = (id) => navigate(`${home}/${id}`)
  const back = () => navigate(home)

  async function newEvent() {
    const { data, error } = await supabase.from('ladder_events')
      .insert({ community_id: c.id, name: 'New ladder', format: 'rotating', is_dupr: false, courts: 2, time_window_minutes: 120, game_minutes: 15 })
      .select('id').single()
    if (!error) setOpenId(data.id)
  }

  if (settings) {
    return <ClubSettings community={c} userId={userId} email={email} lock={lock} isOrganizer={isOrganizer} onSignOut={onSignOut}
      onBack={back} onChanged={onChanged} onLeft={() => { onChanged(); navigate('/host', { replace: true }) }} />
  }
  if (openId) return <HostEvent key={openId} eventId={openId} community={c} onBack={back} onSignOut={onSignOut} />

  return (
    <HostShell onSignOut={onSignOut}>
      {communities.length > 1 && (
        <label className="mb-4 block">
          <span className="sr-only">Community</span>
          <select className="input" value={c.id} onChange={e => onSwitch(e.target.value)}>
            {communities.map(x => <option key={x.id} value={x.id}>{x.name}{x.status !== 'approved' ? ` (${x.status})` : ''}</option>)}
          </select>
        </label>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="heading-lg truncate text-primary">{c.name}</h1>
          <p className="mt-1 text-sm text-muted">{[c.city, `${window.location.host}/c/${c.slug}`].filter(Boolean).join(' · ')}</p>
        </div>
        <Link className="btn-ghost inline-flex min-h-[44px] shrink-0 items-center px-4 text-sm font-bold" to={`${home}/settings`}>Club settings</Link>
      </div>
      {STATUS_NOTE[c.status] && <Notice kind={STATUS_NOTE[c.status].kind} className="mt-4">{STATUS_NOTE[c.status].text}</Notice>}
      {c.status === 'approved' && (
        <div className="mt-4 flex flex-wrap gap-2">
          <a className="btn-ghost min-h-[44px] px-4 text-sm font-bold" href={`/c/${c.slug}`} target="_blank" rel="noreferrer">Open public page</a>
          <CopyButton text={communityUrl(c.slug)} label="Copy page link" />
        </div>
      )}

      <div className="mt-8 flex items-center justify-between gap-3">
        <h2 className="heading-md text-primary">Events</h2>
        <button className="btn-primary min-h-[44px] px-5" onClick={newEvent}>+ New event</button>
      </div>
      <div className="mt-4 space-y-3">
        {events === null && <p className="text-center text-sm text-muted">Loading…</p>}
        {events?.length === 0 && <p className="card text-center text-[15px] text-muted">No events yet. Make one: pick a format, add players, and the fixtures are drawn for you.</p>}
        {events?.map(e => (
          <Link key={e.id} to={`${home}/${e.id}`} className="card flex w-full items-center justify-between gap-3 text-left transition hover:border-border-strong">
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold text-primary">{e.name}</span>
              <span className="mt-0.5 block truncate text-sm text-muted">
                {[fmtEventDate(e.event_date), FORMATS[e.format]?.short, e.is_dupr ? 'DUPR' : null, `${e.ladder_players?.[0]?.count ?? 0} players`].filter(Boolean).join(' · ')}
              </span>
            </span>
            <span className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] ${e.status === 'live' ? 'bg-lime text-on-lime' : e.status === 'completed' ? 'bg-interactive text-inverse' : 'border-[1.5px] border-border text-muted'}`}>
              {e.status === 'completed' ? 'Final' : e.status === 'live' ? 'Live' : 'Draft'}
            </span>
          </Link>
        ))}
      </div>
      {onRequestAnother && <button className="mt-8 text-sm font-bold text-muted underline underline-offset-4" onClick={onRequestAnother}>Request another community</button>}
    </HostShell>
  )
}
