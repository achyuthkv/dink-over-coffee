import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { slugify, slugError, communityUrl } from '../lib/communities.js'
import { FORMATS } from '../lib/formats.js'
import { fmtEventDate } from '../components/ladder/parts.jsx'
import { HostShell, Field, Notice, CopyButton } from './ui.jsx'
import HostEvent from './HostEvent.jsx'

// /host: where other communities run their ladders. Anyone can make an
// account and ask for a community; it stays pending (private) until a
// Dink Over Coffee organizer approves it.
export default function HostApp() {
  const [session, setSession] = useState(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => subscription.unsubscribe()
  }, [])

  if (session === undefined) return <HostShell><p className="text-center text-sm text-muted">Loading…</p></HostShell>
  if (!session) return <HostAuth />
  return <HostHome session={session} />
}

// ── Sign in / create account ───────────────────────────────────────────
function HostAuth() {
  // /host?start=1 (the Start free buttons) opens on Create account.
  const [mode, setMode] = useState(() => new URLSearchParams(window.location.search).has('start') ? 'signup' : 'signin') // signin | signup | reset
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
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
          live scores on a public page, a sign-up link for players, and a DUPR upload file when you need one. Free.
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
function HostHome({ session }) {
  const isOrganizer = session.user.app_metadata?.role === 'admin'
  const [communities, setCommunities] = useState(null)
  const [activeId, setActiveId] = useState(null)
  const [requesting, setRequesting] = useState(false)

  const load = useCallback(async () => {
    let list
    if (isOrganizer) {
      const { data } = await supabase.from('communities').select('*').order('name')
      list = data || []
    } else {
      const { data } = await supabase.from('community_hosts').select('role, communities(*)').eq('user_id', session.user.id)
      list = (data || []).map(r => ({ ...r.communities, myRole: r.role })).filter(c => c.id)
    }
    setCommunities(list)
    setActiveId(id => (list.some(c => c.id === id) ? id : list[0]?.id ?? null))
  }, [isOrganizer, session.user.id])
  useEffect(() => { load() }, [load])

  const signOut = () => supabase.auth.signOut()

  if (communities === null) return <HostShell onSignOut={signOut}><p className="text-center text-sm text-muted">Loading…</p></HostShell>
  if (requesting || communities.length === 0) {
    return <RequestCommunity onSignOut={signOut} onCancel={communities.length ? () => setRequesting(false) : null} onDone={async (id) => { setRequesting(false); await load(); setActiveId(id) }} />
  }
  const active = communities.find(c => c.id === activeId)
  return (
    <CommunityHome
      community={active}
      communities={communities}
      onSwitch={setActiveId}
      onRequestAnother={isOrganizer ? null : () => setRequesting(true)}
      onChanged={load}
      onSignOut={signOut}
    />
  )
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
    if (error) setError(error.message); else onDone(data)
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

function CommunityHome({ community: c, communities, onSwitch, onRequestAnother, onChanged, onSignOut }) {
  const [events, setEvents] = useState(null)
  const [openId, setOpenId] = useState(null)
  const [editing, setEditing] = useState(false)

  const loadEvents = useCallback(async () => {
    const { data } = await supabase.from('ladder_events').select('*, ladder_players(count)').eq('community_id', c.id)
      .order('event_date', { ascending: false, nullsFirst: true }).order('created_at', { ascending: false })
    setEvents(data || [])
  }, [c.id])
  useEffect(() => { setEvents(null); setOpenId(null); loadEvents() }, [loadEvents])

  async function newEvent() {
    const { data, error } = await supabase.from('ladder_events')
      .insert({ community_id: c.id, name: 'New ladder', format: 'rotating', is_dupr: false, courts: 2, time_window_minutes: 120, game_minutes: 15 })
      .select('id').single()
    if (!error) setOpenId(data.id)
  }

  if (openId) return <HostEvent eventId={openId} community={c} onBack={() => { setOpenId(null); loadEvents() }} onSignOut={onSignOut} />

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
        <button className="btn-ghost min-h-[44px] shrink-0 px-4 text-sm font-bold" onClick={() => setEditing(v => !v)}>{editing ? 'Close' : 'Edit'}</button>
      </div>
      {STATUS_NOTE[c.status] && <Notice kind={STATUS_NOTE[c.status].kind} className="mt-4">{STATUS_NOTE[c.status].text}</Notice>}
      {c.status === 'approved' && (
        <div className="mt-4 flex flex-wrap gap-2">
          <a className="btn-ghost min-h-[44px] px-4 text-sm font-bold" href={`/c/${c.slug}`} target="_blank" rel="noreferrer">Open public page</a>
          <CopyButton text={communityUrl(c.slug)} label="Copy page link" />
        </div>
      )}
      {editing && <EditCommunity community={c} onSaved={() => { setEditing(false); onChanged() }} />}

      <div className="mt-8 flex items-center justify-between gap-3">
        <h2 className="heading-md text-primary">Events</h2>
        <button className="btn-primary min-h-[44px] px-5" onClick={newEvent}>+ New event</button>
      </div>
      <div className="mt-4 space-y-3">
        {events === null && <p className="text-center text-sm text-muted">Loading…</p>}
        {events?.length === 0 && <p className="card text-center text-[15px] text-muted">No events yet. Make one: pick a format, add players, and the fixtures are drawn for you.</p>}
        {events?.map(e => (
          <button key={e.id} onClick={() => setOpenId(e.id)} className="card flex w-full items-center justify-between gap-3 text-left transition hover:border-border-strong">
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold text-primary">{e.name}</span>
              <span className="mt-0.5 block truncate text-sm text-muted">
                {[fmtEventDate(e.event_date), FORMATS[e.format]?.short, e.is_dupr ? 'DUPR' : null, `${e.ladder_players?.[0]?.count ?? 0} players`].filter(Boolean).join(' · ')}
              </span>
            </span>
            <span className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] ${e.status === 'live' ? 'bg-lime text-on-lime' : e.status === 'completed' ? 'bg-interactive text-inverse' : 'border-[1.5px] border-border text-muted'}`}>
              {e.status === 'completed' ? 'Final' : e.status === 'live' ? 'Live' : 'Draft'}
            </span>
          </button>
        ))}
      </div>
      {onRequestAnother && <button className="mt-8 text-sm font-bold text-muted underline underline-offset-4" onClick={onRequestAnother}>Request another community</button>}
    </HostShell>
  )
}

function EditCommunity({ community: c, onSaved }) {
  const [form, setForm] = useState({ name: c.name, city: c.city || '', about: c.about || '', dupr_club_id: c.dupr_club_id || '' })
  const [error, setError] = useState(null)
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))
  async function save(e) {
    e.preventDefault()
    const patch = { name: form.name.trim(), city: form.city.trim() || null, about: form.about.trim() || null, dupr_club_id: form.dupr_club_id.trim() || null }
    const { error } = await supabase.from('communities').update(patch).eq('id', c.id)
    if (error) setError(error.message); else onSaved()
  }
  return (
    <form onSubmit={save} className="card mt-4 space-y-4">
      <Field label="Name"><input required maxLength={60} className="input" value={form.name} onChange={set('name')} /></Field>
      <Field label="City"><input maxLength={60} className="input" value={form.city} onChange={set('city')} /></Field>
      <Field label="About"><textarea maxLength={400} rows={3} className="input" value={form.about} onChange={set('about')} /></Field>
      <Field label="DUPR club ID" hint="From your club's DUPR page link. Used in the DUPR upload file.">
        <input inputMode="numeric" className="input" value={form.dupr_club_id} onChange={e => setForm(f => ({ ...f, dupr_club_id: e.target.value.replace(/\D/g, '') }))} />
      </Field>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      <button className="btn-primary w-full">Save</button>
    </form>
  )
}
