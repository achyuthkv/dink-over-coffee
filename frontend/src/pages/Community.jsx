import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../supabase.js'
import { FORMATS, standings, eventSlotMinutes } from '../lib/formats.js'
import { tablePlayers, activeOnly } from '../lib/redraw.js'
import { fmtClock, roundStart } from '../lib/clock.js'
import { standingsText, whatsappUrl } from '../lib/share.js'
import { sitOutsByRound } from '../lib/roster.js'
import { useLadder, namesOf, fmtEventDate, RoundList, StandingsTable, Podium } from '../components/ladder/parts.jsx'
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

export function PublicShell({ children, community }) {
  useLaddersTab()
  return (
    <div className="flex min-h-full flex-col bg-bg">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-5 py-3">
          {community
            ? <Link to={`/c/${community.slug}`} className="min-w-0 truncate text-base font-extrabold text-primary">{community.name}</Link>
            : <span />}
          <SiteLink to={playladderHome()} className="flex shrink-0 items-center gap-2 text-xs font-semibold text-muted hover:text-primary" aria-label="Playladder by Dink Over Coffee">
            <span className="hidden sm:inline">Made with</span>
            <LaddersLogo size="xs" endorse={false} />
          </SiteLink>
        </div>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-8">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-2xl flex-col items-center gap-3 px-5 py-8 text-center">
          <SiteLink to={playladderHome()} aria-label="Playladder by Dink Over Coffee"><LaddersLogo size="md" /></SiteLink>
          <p className="text-sm text-muted">Run your own ladder: singles, doubles, Americano, King of the Court. <SiteLink to={playladderHome()} className="font-bold text-secondary underline underline-offset-4">Get started</SiteLink></p>
          <Link to="/clubs" className="text-sm font-bold text-primary underline underline-offset-4">More clubs</Link>
        </div>
      </footer>
    </div>
  )
}

function useCommunity(slug) {
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    let live = true
    ;(async () => {
      const { data: c } = await supabase.from('communities').select('id, slug, name, city, about').eq('slug', slug).eq('status', 'approved').maybeSingle()
      if (!c) { if (live) setState({ loading: false, community: null }); return }
      const { data: events } = await supabase.from('ladder_events')
        .select('id, name, event_date, venue, status, format, is_dupr, ladder_players(count)')
        .eq('community_id', c.id).neq('status', 'draft')
        .order('event_date', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(50)
      if (live) setState({ loading: false, community: c, events: events || [] })
    })()
    return () => { live = false }
  }, [slug])
  return state
}

function useTitle(title) {
  useEffect(() => { if (title) document.title = title }, [title])
}

export function CommunityPage() {
  const { slug } = useParams()
  const { loading, community, events } = useCommunity(slug)
  useTitle(community ? `${community.name} ladders` : null)
  if (loading) return <PublicShell><p className="text-center text-sm text-muted">Loading…</p></PublicShell>
  if (!community) return <NotListed />
  const live = events.filter(e => e.status === 'live')
  const done = events.filter(e => e.status === 'completed')
  return (
    <PublicShell community={community}>
      <p className="eyebrow text-secondary">{community.city || 'Pickleball'}</p>
      <h1 className="heading-lg mt-1 text-primary">{community.name}</h1>
      {community.about && <p className="mt-3 text-[15px] text-muted">{community.about}</p>}
      {live.length > 0 && <EventList title="On now" events={live} slug={slug} />}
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
            {e.status === 'live' && <span className="shrink-0 rounded-full bg-lime px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-lime">Live</span>}
          </Link>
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

  return (
    <PublicShell community={community}>
      <p className="eyebrow text-secondary">{[fmt.label, groups ? 'Groups and final' : null, event.is_dupr ? 'DUPR' : null].filter(Boolean).join(' · ')}</p>
      <h1 className="heading-lg mt-1 text-primary">{event.name}</h1>
      <p className="mt-1 text-sm text-muted">{[fmtEventDate(event.event_date), times, event.venue].filter(Boolean).join(' · ')}</p>
      {!final && event.status === 'live' && <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-lime px-3 py-1 text-xs font-extrabold uppercase tracking-[0.08em] text-on-lime"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" />Live scores</p>}
      {shareRows.some(r => r.played) && <a href={whatsappUrl(shareText)} target="_blank" rel="noreferrer" className="btn-ghost mt-4 flex w-fit min-h-[44px] px-4 text-sm font-bold">Share on WhatsApp</a>}

      {players.length > 0 && (
        <label className="mt-6 block">
          <span className="mb-1.5 ml-4 block text-xs font-bold uppercase tracking-[0.08em] text-muted">Follow a player</span>
          <select className="input" value={follow} onChange={e => setFollow(e.target.value)}>
            <option value="">Everyone</option>
            {[...shown].sort((a, b) => a.name.localeCompare(b.name)).map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
          </select>
        </label>
      )}

      {groups
        ? finalRows.some(r => r.played) && (
          <div className="mt-8">
            <Podium rows={finalRows} final={finalDone} rankBy={fmt.rankBy} title="the champion" />
            {plateDone && plateRows[0] && <p className="mt-3 text-[15px] text-muted">Plate winner: <strong className="text-primary">{plateRows[0].name}</strong></p>}
          </div>
        )
        : rows.some(r => r.played) && <div className="mt-8"><Podium rows={rows} final={final} rankBy={fmt.rankBy} title={event.format === 'kotc' ? 'king / queen of the court' : 'the champion'} /></div>}

      <section className="mt-8">
        <h2 className="heading-md mb-3 text-primary">Standings</h2>
        {groups
          ? <GroupResults event={event} players={shown} fixtures={fixtures} highlight={follow || null} />
          : <StandingsTable rows={rows} highlight={follow || null} rankBy={fmt.rankBy} unit={fmt.fixedTeams ? 'Team' : 'Player'} />}
        {groups && <p className="mt-2 text-xs text-muted">The top {event.advance_count} of each group play the final.</p>}
        {fmt.rankBy === 'points' && <p className="mt-2 text-xs text-muted">Americano: every point you score counts, whoever your partner.</p>}
        {fmt.rankBy === 'court' && <p className="mt-2 text-xs text-muted">Court points: a win on a higher court is worth more. Court 1 is the top court.</p>}
      </section>

      <section className="mt-8">
        <h2 className="heading-md mb-3 text-primary">Games</h2>
        <RoundList fixtures={fixtures} names={names} highlight={follow || null} liveRound={liveRound} newestFirst={!final} sitOuts={sitOuts} timeOf={event.start_time ? timeOf : null} empty="The draw isn't out yet." />
      </section>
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

// /clubs: every approved club, Dink Over Coffee first, then a way in for
// groups that want their own page.
export function ClubsPage() {
  const clubs = useClubs()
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
        {list?.map(c => (
          <Link key={c.slug} to={`/c/${c.slug}`} className="card flex items-center justify-between gap-3 transition hover:border-border-strong">
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold text-primary">{c.name}</span>
              <span className="mt-0.5 block truncate text-sm text-muted">
                {[c.city, c.slug === DOC_COMMUNITY ? (isPlayladderHost() ? 'The club behind Playladder' : 'Hosts this site') : null].filter(Boolean).join(' · ') || 'Pickleball'}
              </span>
              {c.about && <span className="mt-1.5 line-clamp-2 block text-sm text-muted">{c.about}</span>}
            </span>
            <svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" className="shrink-0 text-muted"><path d="m9 6 6 6-6 6" /></svg>
          </Link>
        ))}
      </div>
      <section className="card mt-10 text-center">
        <h2 className="heading-md text-primary">Run a group?</h2>
        <p className="mt-2 text-[15px] text-muted">Get your own page with sign-up links, court scoring and live standings. Singles, doubles, Americano or King of the Court, with or without DUPR.</p>
        <SiteLink to={playladderHome()} className="btn-primary mt-5">See how it works</SiteLink>
      </section>
    </>
  )
}
