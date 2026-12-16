import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../supabase.js'
import { FORMATS } from '../lib/formats.js'
import { useLadder, namesOf, fmtEventDate, StatusChip } from '../components/ladder/parts.jsx'
import ScoreSheet from '../components/ladder/ScoreSheet.jsx'
import CourtGames, { useCourtChoice } from '../components/ladder/CourtGames.jsx'
import { PublicShell } from './Community.jsx'
import { fmtClock } from '../lib/clock.js'
import { calendarWindow, icsFile, icsHref, googleCalendarUrl, mapsUrl } from '../lib/calendar.js'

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
  const day = fmtEventDate(info.event_date)
  const times = info.start_time ? (info.end_time ? `${fmtClock(info.start_time)} to ${fmtClock(info.end_time)}` : `from ${fmtClock(info.start_time)}`) : null
  const cal = { id: eventId, title: `${info.event_name} · ${community.name}`, location: info.venue, details: `${community.name} on Playladder`, window: calendarWindow(info) }
  const ics = icsFile(cal)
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

      {(day || times || info.venue) && (
        <div className="mt-5 rounded-[24px] border-[1.5px] border-border bg-bg px-5 py-4">
          {day && <p className="text-[1.6rem] font-black leading-tight tracking-[-0.01em] text-primary">{day}</p>}
          {times && <p className={`${day ? 'mt-0.5 text-[17px] font-bold' : 'text-[1.6rem] font-black'} text-primary`}>{times}</p>}
          {info.venue && (
            <a href={mapsUrl(info.venue)} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[15px] font-bold text-secondary underline underline-offset-4">
              <svg aria-hidden="true" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" className="shrink-0"><path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
              {info.venue}
            </a>
          )}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <StatusChip kind="open" />
        <span className="text-sm font-semibold text-muted">{info.signups > 0 ? `${info.signups} in so far` : 'Be the first in'}</span>
      </div>

      {done ? (
        <div className="card mt-6 text-center">
          <span aria-hidden="true" className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-mint text-on-mint">
            <svg width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
          </span>
          <h2 className="heading-md mt-4 text-primary">You&apos;re in</h2>
          <p className="mx-auto mt-2 max-w-[440px] text-[15px] text-muted">{community.name} will confirm the roster. Live scores and results go up on their page once play starts.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {ics && <a href={icsHref(ics)} download={`${info.event_name.replace(/[^\w -]+/g, '').trim() || 'ladder'}.ics`} className="btn-primary">Add to calendar</a>}
            <Link to={`/c/${community.slug}`} className="btn-ghost min-h-[52px]">See {community.name}</Link>
          </div>
          {ics && <a href={googleCalendarUrl(cal)} target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm font-bold text-secondary underline underline-offset-4">Or add to Google Calendar</a>}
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
// With &court=N (a court's own link) the page shows only that court, and
// the database only takes scores for that court's games.
export function ScorePage() {
  const { eventId } = useParams()
  const [params] = useSearchParams()
  const token = params.get('t')
  const fixedCourt = Number(params.get('court')) > 0 ? Number(params.get('court')) : null
  const [event, setEvent] = useState(undefined)
  const [open, setOpen] = useState(null)
  const [saved, setSaved] = useState(null)
  const [chosen, setChosen] = useCourtChoice(eventId)
  const { players, fixtures, loading, reload } = useLadder(eventId)
  const names = useMemo(() => namesOf(players), [players])

  useEffect(() => {
    supabase.from('ladder_events').select('*, communities!inner(slug, name)').eq('id', eventId).maybeSingle().then(({ data }) => setEvent(data))
  }, [eventId])

  if (event === undefined || loading) return <PublicShell><p className="text-center text-sm text-muted">Loading…</p></PublicShell>
  if (!event || !token || !event.score_link_on || event.status !== 'live') return <Closed what="scoring link" event={event} />

  const openFixture = fixtures.find(f => f.id === open)
  const save = (f, a, b) => supabase.rpc('ladder_score_by_link', { p_event: eventId, p_token: token, p_fixture: f.id, p_a: a, p_b: b })

  return (
    <PublicShell community={event.communities}>
      <p className="eyebrow text-secondary">{fixedCourt ? `Scoring · Court ${fixedCourt}` : 'Scoring'}</p>
      <h1 className="heading-lg mt-1 text-primary">{event.name}</h1>
      <p className="mt-1 text-sm text-muted">Tap your game, enter both scores, save. Everyone's page updates at once.</p>
      {saved && <p role="status" className="mt-4 rounded-3xl bg-mint px-5 py-3 text-sm font-semibold text-on-mint">{saved}</p>}

      <div className="mt-6">
        <CourtGames fixtures={fixtures} names={names}
          court={fixedCourt ?? chosen} setCourt={fixedCourt ? undefined : setChosen}
          onScore={f => { setOpen(f.id); setSaved(null) }}
          doneHint="a mistake? ask the organizer" />
      </div>

      {openFixture && (
        <ScoreSheet key={openFixture.id} fixture={openFixture} names={names} save={save} canClear={false}
          format={event.format}
          onClose={() => setOpen(null)}
          onSaved={() => { setOpen(null); setSaved(`Saved round ${openFixture.round}, court ${openFixture.court}.`); reload() }} />
      )}
      <Link to={`/c/${event.communities.slug}/${event.id}`} className="btn-ghost mt-8 inline-flex min-h-[44px] px-5 text-sm font-bold">See standings</Link>
    </PublicShell>
  )
}

// A closed link still lands somewhere: when the event is public, name it
// and link to its standings.
function Closed({ what, event }) {
  const done = event?.status === 'completed'
  return (
    <PublicShell community={event?.communities}>
      <div className="card text-center">
        {event && <p className="eyebrow text-secondary">{event.name}</p>}
        <h1 className={`heading-md text-primary ${event ? 'mt-2' : ''}`}>{done ? 'Scoring is over' : `This ${what} isn't open`}</h1>
        <p className="mt-2 text-[15px] text-muted">
          {done ? 'The scores are locked. The final standings are up.' : 'It may have been closed by the organizer, or the link is incomplete. Ask them for a fresh one.'}
        </p>
        {event && <Link to={`/c/${event.communities.slug}/${event.id}`} className="btn-primary mt-5 inline-flex">{done ? 'See results' : 'See standings'}</Link>}
      </div>
    </PublicShell>
  )
}
