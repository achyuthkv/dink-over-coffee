import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../supabase.js'
import { FORMATS } from '../lib/formats.js'
import { currentRound } from '../lib/ladder.js'
import { useLadder, namesOf, fmtEventDate, GameCard } from '../components/ladder/parts.jsx'
import ScoreSheet from '../components/ladder/ScoreSheet.jsx'
import { PublicShell } from './Community.jsx'
import { CourtLines } from '../components/brand.jsx'

const FIELD = 'mb-1.5 ml-4 block text-xs font-bold uppercase tracking-[0.08em] text-muted'

// /join/:eventId?t=<token>: a player signs up for an event.
export function JoinPage() {
  const { eventId } = useParams()
  const [params] = useSearchParams()
  const token = params.get('t')
  const [info, setInfo] = useState(undefined)
  const [form, setForm] = useState({ name: '', phone: '', dupr: '', partner: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!token) { setInfo(null); return }
    supabase.rpc('ladder_signup_info', { p_event: eventId, p_token: token }).then(({ data }) => setInfo(data?.[0] || null))
  }, [eventId, token])

  if (info === undefined) return <PublicShell><p className="text-center text-sm text-muted">Loading…</p></PublicShell>
  if (!info) return <Closed what="sign-up link" />
  const community = { name: info.community_name, slug: info.community_slug }
  const fixedTeams = FORMATS[info.format]?.fixedTeams
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError(null)
    const { error } = await supabase.rpc('ladder_signup', {
      p_event: eventId, p_token: token, p_name: form.name, p_phone: form.phone,
      p_dupr: form.dupr || null, p_partner: fixedTeams ? form.partner || null : null
    })
    setBusy(false)
    if (error) setError(error.message); else setDone(true)
  }

  return (
    <PublicShell community={community}>
      <p className="eyebrow text-secondary">{[FORMATS[info.format]?.label, info.is_dupr ? 'DUPR' : null].filter(Boolean).join(' · ')}</p>
      <h1 className="heading-lg mt-1 text-primary">{info.event_name}</h1>
      <p className="mt-1 text-sm text-muted">{[fmtEventDate(info.event_date), info.venue, `${info.signups} signed up`].filter(Boolean).join(' · ')}</p>

      {done ? (
        <div className="mt-6 space-y-4">
          <div className="on-block block-panel relative isolate overflow-hidden p-8 text-center sm:p-10">
            <CourtLines />
            <p className="hand -rotate-3 text-[2rem] text-lime">see you on the court!</p>
            <h2 className="mt-1 display-xl text-[clamp(2.75rem,9vw,4rem)]">You&apos;re in.</h2>
            <p className="mt-3 text-[15px] font-bold text-mint">{[fmtEventDate(info.event_date), info.venue].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="card text-center">
            <p className="text-[15px] text-muted">{community.name} will confirm the roster. Live scores and results go up on their page once play starts.</p>
            <Link to={`/c/${community.slug}`} className="btn-primary mt-5 inline-flex">See {community.name}</Link>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="card mt-6 space-y-4">
          <label className="block"><span className={FIELD}>Your name</span>
            <input required maxLength={60} autoComplete="name" className="input" value={form.name} onChange={set('name')} /></label>
          <label className="block"><span className={FIELD}>Phone</span>
            <input required type="tel" inputMode="tel" autoComplete="tel" className="input" value={form.phone} onChange={set('phone')} placeholder="e.g. 98765 43210" />
            <span className="ml-4 mt-1 block text-xs text-muted">Only the organizers see this. Signing up again with the same number updates your entry.</span></label>
          {info.is_dupr && (
            <label className="block"><span className={FIELD}>DUPR ID</span>
              <input required maxLength={12} autoCapitalize="characters" className="input uppercase" value={form.dupr} onChange={set('dupr')} placeholder="e.g. AB12C3" />
              <span className="ml-4 mt-1 block text-xs text-muted">This is a DUPR event: scores go to DUPR. Find your ID in the DUPR app under your profile.</span></label>
          )}
          {fixedTeams && (
            <label className="block"><span className={FIELD}>Partner's name</span>
              <input maxLength={60} className="input" value={form.partner} onChange={set('partner')} /></label>
          )}
          {error && <p role="alert" className="text-sm text-error">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing up…' : 'Sign up'}</button>
          <p className="text-center text-xs text-muted">By signing up you share your name{info.is_dupr ? ', DUPR ID' : ''} and phone with {community.name}. Your name appears on the public results.</p>
        </form>
      )}
    </PublicShell>
  )
}

// /score/:eventId?t=<token>: players at the courts enter scores.
export function ScorePage() {
  const { eventId } = useParams()
  const [params] = useSearchParams()
  const token = params.get('t')
  const [event, setEvent] = useState(undefined)
  const [open, setOpen] = useState(null)
  const [saved, setSaved] = useState(null)
  const { players, fixtures, loading, reload } = useLadder(eventId)
  const names = useMemo(() => namesOf(players), [players])

  useEffect(() => {
    supabase.from('ladder_events').select('*, communities!inner(slug, name)').eq('id', eventId).maybeSingle().then(({ data }) => setEvent(data))
  }, [eventId])

  if (event === undefined || loading) return <PublicShell><p className="text-center text-sm text-muted">Loading…</p></PublicShell>
  if (!event || !token || !event.score_link_on || event.status !== 'live') return <Closed what="scoring link" />

  const round = currentRound(fixtures)
  const open1 = fixtures.filter(f => f.status !== 'completed')
  const recent = fixtures.filter(f => f.status === 'completed' && f.round >= (round ?? Infinity) - 1)
  const openFixture = fixtures.find(f => f.id === open)
  const save = (f, a, b) => supabase.rpc('ladder_score_by_link', { p_event: eventId, p_token: token, p_fixture: f.id, p_a: a, p_b: b })

  return (
    <PublicShell community={event.communities}>
      <p className="eyebrow text-secondary">Scoring</p>
      <h1 className="heading-lg mt-1 text-primary">{event.name}</h1>
      <p className="mt-1 text-sm text-muted">Tap your game, enter both scores, save. Everyone's page updates at once.</p>
      {saved && <p role="status" className="mt-4 rounded-3xl bg-mint px-5 py-3 text-sm font-semibold text-on-mint">{saved}</p>}

      {!round && <p className="card mt-6 text-center text-[15px] text-muted">All games are scored.</p>}
      {[...new Set(open1.map(f => f.round))].map(r => (
        <section key={r} className="mt-6" aria-label={`Round ${r}`}>
          <h2 className="text-sm font-extrabold uppercase tracking-[0.1em] text-primary">Round {r}{r === round && <span className="text-[11px] tracking-[0.08em] text-secondary"> · now</span>}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {open1.filter(f => f.round === r).map(f => (
              <button key={f.id} className="rounded-[24px] text-left" onClick={() => { setOpen(f.id); setSaved(null) }} aria-label={`Enter score, round ${f.round} court ${f.court}`}>
                <GameCard fixture={f} names={names} cta="Tap to score" />
              </button>
            ))}
          </div>
        </section>
      ))}
      {recent.length > 0 && (
        <>
          <h2 className="mt-8 text-sm font-extrabold uppercase tracking-[0.1em] text-primary">Just scored</h2>
          <p className="mt-1 text-sm text-muted">A mistake? Ask the organizer to fix it.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">{recent.slice(-6).reverse().map(f => <GameCard key={f.id} fixture={f} names={names} />)}</div>
        </>
      )}
      {openFixture && (
        <ScoreSheet key={openFixture.id} fixture={openFixture} names={names} save={save} canClear={false}
          format={event.format} pointsTotal={event.points_total} dupr={event.is_dupr}
          onClose={() => setOpen(null)}
          onSaved={() => { setOpen(null); setSaved(`Saved round ${openFixture.round}, court ${openFixture.court}.`); reload() }} />
      )}
      <Link to={`/c/${event.communities.slug}/${event.id}`} className="btn-ghost mt-8 inline-flex min-h-[44px] px-5 text-sm font-bold">See standings</Link>
    </PublicShell>
  )
}

function Closed({ what }) {
  return (
    <PublicShell>
      <div className="card text-center">
        <h1 className="heading-md text-primary">This {what} isn't open</h1>
        <p className="mt-2 text-[15px] text-muted">It may have been closed by the organizer, or the link is incomplete. Ask them for a fresh one.</p>
      </div>
    </PublicShell>
  )
}
