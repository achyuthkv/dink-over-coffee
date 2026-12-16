import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../supabase.js'
import { FORMATS, standings, eventSlotMinutes } from '../lib/formats.js'
import { tablePlayers, activeOnly } from '../lib/redraw.js'
import { fmtClock, roundStart } from '../lib/clock.js'
import { standingsText, whatsappUrl } from '../lib/share.js'
import { sitOutsByRound } from '../lib/roster.js'
import { useLadder, namesOf, fmtEventDate, RoundList, StandingsTable, Podium, StatusChip } from '../components/ladder/parts.jsx'
import { currentRound } from '../lib/ladder.js'
import { hasGroups } from '../lib/stages.js'
import { GroupResults, useFinalRows } from '../components/ladder/groups.jsx'
import LaddersLogo, { useLaddersTab } from '../components/LaddersLogo.jsx'
import { useClubs } from '../lib/useClubs.js'
import { DOC_COMMUNITY } from '../lib/communities.js'
import SiteLink from '../components/SiteLink.jsx'
import { playladderHome, docLink, isPlayladderHost } from '../lib/site.js'

// Public pages for a community: /c/:slug lists its events, and
// /c/:slug/:eventId shows one with live standings and games.

// Shared look for every public Playladder page: the club leads, Playladder
// whispers (a small "Made with" mark up top and one quiet line at the
// bottom). Data pages sit on paper so tables lie flat. `wide` lets the
// results page use two columns from 1024px.
export function PublicShell({ children, community, wide = false }) {
  useLaddersTab()
  const width = wide ? 'max-w-2xl lg:max-w-6xl' : 'max-w-2xl'
  return (
    <div className="flex min-h-full flex-col bg-surface">
      <header className="border-b border-border">
        <div className={`mx-auto flex items-center justify-between gap-3 px-5 py-3 ${width}`}>
          {community
            ? <Link to={`/c/${community.slug}`} className="flex min-w-0 items-center gap-2.5 text-base font-extrabold text-primary"><ClubTile name={community.name} size="sm" /><span className="truncate">{community.name}</span></Link>
            : <span />}
          <SiteLink to={playladderHome()} className="flex shrink-0 items-center gap-2 text-xs font-semibold text-muted hover:text-primary" aria-label="Made with Playladder">
            <span className="hidden sm:inline">Made with</span>
            <LaddersLogo size="xs" />
          </SiteLink>
        </div>
      </header>
      <main className={`mx-auto w-full flex-1 px-5 pb-16 pt-8 ${width}`}>{children}</main>
      <footer className="border-t border-border">
        <p className={`mx-auto px-5 py-6 text-center text-sm text-muted ${width}`}>
          Made with <SiteLink to={playladderHome()} className="font-bold text-primary hover:text-secondary">Playladder</SiteLink>
          <span aria-hidden="true"> · </span>
          <SiteLink to={playladderHome()} className="font-bold text-secondary underline underline-offset-4">Run your own</SiteLink>
          <span aria-hidden="true"> · </span>
          <Link to="/clubs" className="font-bold text-secondary underline underline-offset-4">More clubs</Link>
        </p>
      </footer>
    </div>
  )
}

// A club's face until clubs can add a logo: its initials on a mint tile.
export function ClubTile({ name = '', size = 'md' }) {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(w => w && !/^(the|of|and)$/i.test(w))
  const initials = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] || '?').slice(0, 2)).toUpperCase()
  const box = { sm: 'h-7 w-7 rounded-lg text-[11px]', md: 'h-12 w-12 rounded-2xl text-base', lg: 'h-16 w-16 rounded-[20px] text-xl' }[size]
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center bg-mint font-black tracking-[-0.02em] text-on-mint ${box}`}>{initials}</span>
}

function useCommunity(slug) {
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    let live = true
    ;(async () => {
      const { data: c } = await supabase.from('communities').select('id, slug, name, city, about').eq('slug', slug).eq('status', 'approved').maybeSingle()
      if (!c) { if (live) setState({ loading: false, community: null }); return }
      const [{ data: events }, { data: upcoming }] = await Promise.all([
        supabase.from('ladder_events')
          .select('id, name, event_date, start_time, venue, status, format, is_dupr, ladder_players(count)')
          .eq('community_id', c.id).neq('status', 'draft')
          .order('event_date', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(50),
        supabase.rpc('club_upcoming', { p_slug: slug })
      ])
      if (live) setState({ loading: false, community: c, events: events || [], upcoming: upcoming || [] })
    })()
    return () => { live = false }
  }, [slug])
  return state
}

// "Wed 16 Dec · 7:00 pm"
function when(e) {
  return [fmtEventDate(e.event_date), e.start_time ? fmtClock(e.start_time) : null].filter(Boolean).join(' · ')
}

function useTitle(title) {
  useEffect(() => { if (title) document.title = title }, [title])
}

export function CommunityPage() {
  const { slug } = useParams()
  const { loading, community, events, upcoming } = useCommunity(slug)
  useTitle(community ? `${community.name} ladders` : null)
  if (loading) return <PublicShell><p className="text-center text-sm text-muted">Loading…</p></PublicShell>
  if (!community) return <NotListed />
  const live = events.filter(e => e.status === 'live')
  const done = events.filter(e => e.status === 'completed')
  return (
    <PublicShell community={community}>
      <div className="flex items-center gap-4">
        <ClubTile name={community.name} size="lg" />
        <div className="min-w-0">
          <h1 className="heading-lg text-primary">{community.name}</h1>
          <p className="mt-1.5 text-sm font-semibold text-muted">{community.city || 'Pickleball'}</p>
        </div>
      </div>
      {community.about && <p className="mt-4 text-[15px] leading-[1.6] text-muted">{community.about}</p>}
      {live.length > 0 && <EventList title="Live now" events={live} slug={slug} />}
      {upcoming.length > 0 && <UpcomingList events={upcoming} />}
      <EventList title="Results" events={done} slug={slug} empty="No finished events yet." />
    </PublicShell>
  )
}

function EventList({ title, events, slug, empty }) {
  return (
    <section className="mt-8">
      <h2 className="heading-md text-primary">{title}</h2>
      <div className="mt-3 space-y-3">
        {events.length === 0 && <p className="card text-center text-[15px] text-muted">{empty}</p>}
        {events.map(e => (
          <Link key={e.id} to={`/c/${slug}/${e.id}`} className="card flex items-center justify-between gap-3 transition hover:border-border-strong">
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold text-primary">{e.name}</span>
              <span className="mt-0.5 block truncate text-sm text-muted">
                {[fmtEventDate(e.event_date), FORMATS[e.format]?.short, e.is_dupr ? 'DUPR' : null, `${e.ladder_players?.[0]?.count ?? 0} players`].filter(Boolean).join(' · ')}
              </span>
            </span>
            {e.status === 'live'
              ? <StatusChip kind="live" />
              : <svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" className="shrink-0 text-muted"><path d="m9 6 6 6-6 6" /></svg>}
          </Link>
        ))}
      </div>
    </section>
  )
}

// Events still taking sign-ups. They aren't public pages yet (the draw
// isn't out), so a row only links somewhere when the host chose to show a
// Sign up button.
function UpcomingList({ events }) {
  return (
    <section className="mt-8">
      <h2 className="heading-md text-primary">Coming up</h2>
      <div className="mt-3 space-y-3">
        {events.map(e => (
          <div key={e.id} className="card flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <span className="min-w-0">
              <StatusChip kind="open" />
              <span className="mt-2 block text-[15px] font-extrabold text-primary">{e.name}</span>
              <span className="mt-0.5 block text-sm text-muted">
                {[when(e), e.venue, FORMATS[e.format]?.short, e.is_dupr ? 'DUPR' : null, e.players ? `${e.players} in` : null].filter(Boolean).join(' · ')}
              </span>
            </span>
            {e.signup_token && <Link to={`/join/${e.id}?t=${e.signup_token}`} className="btn-primary min-h-[44px] px-5">Sign up</Link>}
          </div>
        ))}
      </div>
    </section>
  )
}

export function EventPage() {
  const { slug, eventId } = useParams()
  const [state, setState] = useState({ loading: true })
  const [follow, setFollow] = useState('')
  const { players, fixtures, loading } = useLadder(eventId)

  useEffect(() => {
    let live = true
    ;(async () => {
      const { data } = await supabase.from('ladder_events').select('*, communities!inner(id, slug, name, status)').eq('id', eventId).eq('communities.slug', slug).maybeSingle()
      if (live) setState({ loading: false, event: data })
    })()
    const ch = supabase.channel(`pub-event-${eventId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'ladder_events', filter: `id=eq.${eventId}` }, ({ new: e }) => setState(s => (s.event ? { ...s, event: { ...s.event, ...e } } : s)))
      .subscribe()
    return () => { live = false; supabase.removeChannel(ch) }
  }, [slug, eventId])

  const event = state.event
  const fmt = event && FORMATS[event.format]
  const names = useMemo(() => namesOf(players), [players])
  const shown = useMemo(() => tablePlayers(players, fixtures), [players, fixtures])
  const rows = useMemo(() => (event ? standings(event.format, shown, fixtures) : []), [event, shown, fixtures])
  const sitOuts = useMemo(() => sitOutsByRound(activeOnly(players), fixtures), [players, fixtures])
  const finalRows = useFinalRows(event || { format: 'rotating' }, shown, fixtures)
  const plateRows = useFinalRows(event || { format: 'rotating' }, shown, fixtures, 'plate')
  useTitle(event ? `${event.name} · ${event.communities.name}` : null)

  if (state.loading || loading) return <PublicShell><p className="text-center text-sm text-muted">Loading…</p></PublicShell>
  if (!event) return <NotListed />
  const community = event.communities
  const final = event.status === 'completed'
  const liveRound = final ? null : currentRound(fixtures)
  const groups = hasGroups(event)
  const finalFx = fixtures.filter(f => f.stage === 'final')
  const finalDone = finalFx.length > 0 && finalFx.every(f => f.status === 'completed')
  const plateFx = fixtures.filter(f => f.stage === 'plate')
  const plateDone = plateFx.length > 0 && plateFx.every(f => f.status === 'completed')
  const timeOf = (r) => { const t = roundStart(event.start_time, eventSlotMinutes(event), r); return t == null ? null : fmtClock(t) }
  const times = event.start_time ? (event.end_time ? `${fmtClock(event.start_time)} to ${fmtClock(event.end_time)}` : `from ${fmtClock(event.start_time)}`) : null
  const shareRows = groups && finalRows.length ? finalRows : rows
  const shareText = standingsText({ event, rows: shareRows, title: groups && finalRows.length ? 'the final' : final ? 'results' : 'live standings', url: typeof window !== 'undefined' ? window.location.href : null })

  const podium = groups
    ? finalRows.some(r => r.played) && (
      <div className="mt-8">
        <Podium rows={finalRows} final={finalDone} rankBy={fmt.rankBy} title="the champion" note={false} />
        {plateDone && plateRows[0] && <p className="mt-3 text-[15px] text-muted">Plate winner: <strong className="text-primary">{plateRows[0].name}</strong></p>}
      </div>
    )
    : rows.some(r => r.played) && <div className="mt-8"><Podium rows={rows} final={final} rankBy={fmt.rankBy} title={event.format === 'kotc' ? 'king / queen of the court' : 'the champion'} note={false} /></div>

  return (
    <PublicShell community={community} wide>
      <p className="eyebrow text-secondary">{[fmt.label, groups ? 'Groups and final' : null, event.is_dupr ? 'DUPR' : null].filter(Boolean).join(' · ')}</p>
      <h1 className="heading-lg mt-1 text-primary">{event.name}</h1>
      <p className="mt-1 text-sm text-muted">{[fmtEventDate(event.event_date), times, event.venue].filter(Boolean).join(' · ')}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {final ? <StatusChip kind="final" /> : event.status === 'live' && <StatusChip kind="live">{liveRound ? `Live · Round ${liveRound}` : 'Live'}</StatusChip>}
        {shareRows.some(r => r.played) && <a href={whatsappUrl(shareText)} target="_blank" rel="noreferrer" className="btn-ghost min-h-[40px] px-4 text-sm font-bold">Share on WhatsApp</a>}
      </div>

      {podium}

      <div className="mt-8 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-start lg:gap-10">
        <section className="lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto lg:pb-1">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 className="heading-md text-primary">Standings</h2>
            {players.length > 0 && (
              <label className="flex items-center gap-2 text-sm font-semibold text-muted">
                Follow
                <select className="max-w-[11rem] rounded-full border-[1.5px] border-border bg-surface py-2 pl-3.5 pr-8 text-sm font-semibold text-primary focus:border-border-strong" value={follow} onChange={e => setFollow(e.target.value)}>
                  <option value="">No one</option>
                  {[...shown].sort((a, b) => a.name.localeCompare(b.name)).map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
                </select>
              </label>
            )}
          </div>
          {groups
            ? <GroupResults event={event} players={shown} fixtures={fixtures} highlight={follow || null} />
            : <StandingsTable rows={rows} highlight={follow || null} rankBy={fmt.rankBy} unit={fmt.fixedTeams ? 'Team' : 'Player'} />}
          {groups && <p className="mt-2 text-xs text-muted">The top {event.advance_count} of each group play the final.</p>}
          {fmt.rankBy === 'points' && <p className="mt-2 text-xs text-muted">Americano: every point you score counts, whoever your partner.</p>}
          {fmt.rankBy === 'court' && <p className="mt-2 text-xs text-muted">Court points: a win on a higher court is worth more. Court 1 is the top court.</p>}
        </section>

        <section className="mt-8 lg:mt-0">
          <h2 className="heading-md mb-3 text-primary">Games</h2>
          <RoundList compact fixtures={fixtures} names={names} highlight={follow || null} liveRound={liveRound} newestFirst={!final} sitOuts={sitOuts} timeOf={event.start_time ? timeOf : null} empty="The draw isn't out yet." />
        </section>
      </div>
    </PublicShell>
  )
}

function NotListed() {
  return (
    <PublicShell>
      <div className="card text-center">
        <h1 className="heading-md text-primary">Nothing here yet</h1>
        <p className="mt-2 text-[15px] text-muted">This page doesn't exist, or isn't public yet.</p>
        <SiteLink to={isPlayladderHost() ? '/' : docLink('/')} className="btn-primary mt-5 inline-flex">{isPlayladderHost() ? 'Go to Playladder' : 'Go to Dink Over Coffee'}</SiteLink>
      </div>
    </PublicShell>
  )
}

// What's on at each club, for the /clubs list: which have a live event,
// and the next event taking sign-ups.
function useClubActivity() {
  const [state, setState] = useState({ live: new Set(), next: new Map() })
  useEffect(() => {
    let on = true
    Promise.all([
      supabase.from('ladder_events').select('communities!inner(slug)').eq('status', 'live').limit(200),
      supabase.rpc('club_upcoming', {})
    ]).then(([l, u]) => {
      if (!on) return
      const next = new Map()
      for (const e of u.data || []) if (!next.has(e.community_slug)) next.set(e.community_slug, e)
      setState({ live: new Set((l.data || []).map(e => e.communities?.slug)), next })
    })
    return () => { on = false }
  }, [])
  return state
}

// /clubs: every approved club, Dink Over Coffee first, then a way in for
// groups that want their own page.
export function ClubsPage() {
  const clubs = useClubs()
  const activity = useClubActivity()
  useLaddersTab()
  useTitle(isPlayladderHost() ? 'Pickleball clubs · Playladder' : 'Pickleball clubs · Dink Over Coffee')
  const list = clubs ? [...clubs].sort((a, b) => (b.slug === DOC_COMMUNITY) - (a.slug === DOC_COMMUNITY)) : null
  return (
    <>
      <p className="eyebrow text-secondary">Clubs</p>
      <h1 className="heading-lg mt-1 text-primary">Find a club</h1>
      <p className="mt-3 text-[15px] text-muted">Pickleball groups running their ladders here. Open one for results, standings and games as they happen.</p>
      <div className="mt-8 space-y-3">
        {!list && <p className="card text-center text-sm text-muted">Loading…</p>}
        {list && list.length === 0 && <p className="card text-center text-[15px] text-muted">No clubs listed yet.</p>}
        {list?.map(c => {
          const next = activity.next.get(c.slug)
          return (
            <Link key={c.slug} to={`/c/${c.slug}`} className="card flex items-center gap-4 transition hover:border-border-strong">
              <ClubTile name={c.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-extrabold text-primary">{c.name}</span>
                <span className="mt-0.5 block truncate text-sm text-muted">
                  {[c.city, c.slug === DOC_COMMUNITY ? 'The first club on Playladder' : null].filter(Boolean).join(' · ') || 'Pickleball'}
                </span>
                {c.about && <span className="mt-1.5 line-clamp-2 block text-sm text-muted">{c.about}</span>}
                {(activity.live.has(c.slug) || next) && (
                  <span className="mt-2 flex flex-wrap items-center gap-2">
                    {activity.live.has(c.slug) && <StatusChip kind="live">Live now</StatusChip>}
                    {next && <span className="text-sm font-semibold text-secondary">{next.event_date ? `Next: ${when(next)}` : `Sign-ups open: ${next.name}`}</span>}
                  </span>
                )}
              </span>
              <svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" className="shrink-0 text-muted"><path d="m9 6 6 6-6 6" /></svg>
            </Link>
          )
        })}
      </div>
      <section className="card mt-10 text-center">
        <h2 className="heading-md text-primary">Run a group?</h2>
        <p className="mt-2 text-[15px] text-muted">Get your own page with sign-up links, court scoring and live standings. Singles, doubles, Americano or King of the Court, with or without DUPR.</p>
        <SiteLink to={playladderHome()} className="btn-primary mt-5">See how it works</SiteLink>
      </section>
    </>
  )
}
