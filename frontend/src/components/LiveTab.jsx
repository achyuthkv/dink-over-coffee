import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase.js'
import { computeLadderStandings, currentRound } from '../lib/ladder.js'
import { useLadder, namesOf, fmtEventDate, RoundList, StandingsTable, Podium, GameCard } from './ladder/parts.jsx'
import { LoadingNote, Skeleton } from './brand.jsx'

// Finished ladders stay on the Live page for a few days so people can
// look up their results.
const KEEP_FINISHED_DAYS = 3
const FOLLOW_KEY = 'ladder-follow'

function isoDaysAgo(days) {
  const d = new Date(Date.now() - days * 864e5)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d)
}

export default function LiveTab() {
  const [events, setEvents] = useState(null) // null = loading
  const [activeId, setActiveId] = useState(null)

  async function load() {
    const { data, error } = await supabase
      .from('ladder_events')
      .select('*')
      .neq('status', 'draft')
      .order('event_date', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(10)
    const cutoff = isoDaysAgo(KEEP_FINISHED_DAYS)
    const visible = error ? [] : (data || []).filter(e => e.status === 'live' || !e.event_date || e.event_date >= cutoff)
    setEvents(visible)
    setActiveId(id => (visible.some(e => e.id === id) ? id : visible.find(e => e.status === 'live')?.id || visible[0]?.id || null))
  }

  useEffect(() => {
    load()
    const channel = supabase
      .channel('ladder-events')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ladder_events' }, load)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [])

  if (events === null) {
    return (
      <div>
        <Skeleton className="h-10 w-2/3 rounded-full" />
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {[0, 1].map(i => <Skeleton key={i} className="h-[150px] rounded-[24px] border-[1.5px] border-border" />)}
        </div>
        <LoadingNote className="mt-4">checking the scoreboard…</LoadingNote>
      </div>
    )
  }

  if (!events.length) {
    return (
      <div className="overflow-hidden rounded-[28px] border-[1.5px] border-border bg-surface">
        <img src="/photos/paddle-hit.jpg" alt="" className="aspect-[16/9] w-full object-cover" />
        <div className="px-6 py-6 text-center">
          <p className="hand -rotate-2 text-[1.9rem] text-coffee">warming up for the next one</p>
          <h1 className="mt-1 heading-md text-primary">Nothing live right now</h1>
          <p className="mt-2 text-[15px] leading-7 text-muted">Fixtures, scores and the points table show up here on DUPR ladder days. Meanwhile, there&apos;s a session this week.</p>
          <Link to="/events" className="btn-primary mt-5">Book a session</Link>
        </div>
      </div>
    )
  }

  const event = events.find(e => e.id === activeId) || events[0]
  return (
    <div className="space-y-6">
      {events.length > 1 && (
        <div className="scrollbar-hide -mx-5 flex gap-2 overflow-x-auto px-5" role="group" aria-label="Choose a ladder">
          {events.map(e => (
            <button
              key={e.id}
              type="button"
              aria-pressed={e.id === event.id}
              onClick={() => setActiveId(e.id)}
              className={`min-h-[44px] shrink-0 rounded-full border-[1.5px] px-5 text-sm font-bold transition ${e.id === event.id ? 'border-transparent bg-interactive text-inverse' : 'border-border text-primary hover:border-border-strong'}`}
            >
              {e.name}{e.event_date ? ` · ${fmtEventDate(e.event_date)}` : ''}
            </button>
          ))}
        </div>
      )}
      <LadderLive key={event.id} event={event} />
    </div>
  )
}

const TABS = [['table', 'Table'], ['fixtures', 'Fixtures'], ['results', 'Results']]

function LadderLive({ event }) {
  const { players, fixtures, loading, error } = useLadder(event.id)
  const [tab, setTab] = useState('table')
  const [follow, setFollow] = useState(() => { try { return localStorage.getItem(FOLLOW_KEY) || '' } catch { return '' } })

  const names = useMemo(() => namesOf(players), [players])
  const rows = useMemo(() => computeLadderStandings(players, fixtures), [players, fixtures])
  const live = event.status === 'live'
  const final = event.status === 'completed'
  const nowRound = live ? currentRound(fixtures) : null
  const totalRounds = fixtures.reduce((m, f) => Math.max(m, f.round), 0)
  const followId = players.find(p => p.name === follow)?.id
  const mine = (f) => !followId || [f.a1, f.a2, f.b1, f.b2].includes(followId)
  const upcoming = fixtures.filter(f => f.status !== 'completed' && f.round !== nowRound && mine(f))
  const results = fixtures.filter(f => f.status === 'completed' && mine(f))
  const onCourt = fixtures.filter(f => f.round === nowRound)
  const anyScores = fixtures.some(f => f.status === 'completed')
  const sitOuts = useMemo(() => {
    const m = new Map()
    for (const r of new Set(fixtures.map(f => f.round))) {
      const playing = new Set(fixtures.filter(f => f.round === r).flatMap(f => [f.a1, f.a2, f.b1, f.b2]))
      m.set(r, players.filter(p => !playing.has(p.id)).map(p => p.name))
    }
    return m
  }, [players, fixtures])

  function choose(name) {
    setFollow(name)
    try { name ? localStorage.setItem(FOLLOW_KEY, name) : localStorage.removeItem(FOLLOW_KEY) } catch { /* private mode */ }
  }

  const meta = [fmtEventDate(event.event_date), event.venue, `${event.courts} court${event.courts === 1 ? '' : 's'}`].filter(Boolean).join(' · ')

  return (
    <div className="space-y-8">
      <header>
        <p className="hand -rotate-2 text-[1.9rem] text-coffee">{final ? 'that’s a wrap!' : 'live from the court'}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="heading-lg text-primary">{event.name}</h1>
          {live
            ? <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-3 py-1 text-xs font-extrabold uppercase tracking-[0.1em] text-on-lime"><span className="h-2 w-2 animate-pulse rounded-full bg-current motion-reduce:animate-none" />Live</span>
            : <span className="rounded-full bg-interactive px-3 py-1 text-xs font-extrabold uppercase tracking-[0.1em] text-inverse">Final</span>}
        </div>
        <p className="mt-2 text-[15px] text-muted">{meta}</p>
        <p className="mt-1 text-sm text-muted">DUPR · rotating partners — everyone plays with and against everyone.</p>
      </header>

      {loading && <LoadingNote>checking the scoreboard…</LoadingNote>}
      {error && <p className="card text-center text-[15px] text-error">Couldn&apos;t load the scores just now. Pull to refresh in a moment.</p>}

      {!loading && !error && (
        <>
          {players.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="follow" className="text-sm font-bold text-primary">Follow a player</label>
              <select id="follow" value={follow} onChange={e => choose(e.target.value)} className="input !w-auto min-w-[200px] flex-1 sm:flex-none">
                <option value="">Everyone</option>
                {[...players].sort((a, b) => a.name.localeCompare(b.name)).map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
              </select>
            </div>
          )}

          {final && anyScores && <Podium rows={rows} final />}

          {nowRound && (
            <section aria-labelledby="on-court">
              <h2 id="on-court" className="heading-md text-primary">On court now</h2>
              <p className="mt-0.5 text-sm font-bold uppercase tracking-[0.08em] text-secondary">Round {nowRound} of {totalRounds}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {onCourt.map(f => <GameCard key={f.id} fixture={f} names={names} highlight={follow} live={f.status !== 'completed'} />)}
              </div>
            </section>
          )}

          {!final && anyScores && <Podium rows={rows} />}

          {!fixtures.length ? (
            <p className="card text-center text-[15px] text-muted">Fixtures go up here once the draw is made.</p>
          ) : (
            <section>
              <div role="tablist" aria-label="Ladder views" className="flex rounded-full border-[1.5px] border-border bg-surface p-1">
                {TABS.map(([id, label]) => (
                  <button
                    key={id}
                    role="tab"
                    id={`tab-${id}`}
                    aria-selected={tab === id}
                    aria-controls={`panel-${id}`}
                    onClick={() => setTab(id)}
                    className={`min-h-[44px] flex-1 rounded-full text-sm font-extrabold uppercase tracking-[0.08em] transition ${tab === id ? 'bg-interactive text-inverse' : 'text-muted hover:text-primary'}`}
                  >
                    {label}
                    {id === 'results' && results.length > 0 && <span className="ml-1.5 tabular-nums opacity-70">{results.length}</span>}
                  </button>
                ))}
              </div>
              <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="mt-5">
                {tab === 'table' && (
                  <>
                    <StandingsTable rows={rows} highlight={follow} />
                    <p className="mt-3 text-center text-xs text-muted">Ranked by wins, then point difference, then points scored. Updates live.</p>
                  </>
                )}
                {tab === 'fixtures' && (
                  <RoundList fixtures={upcoming} names={names} highlight={follow} sitOuts={sitOuts} empty={follow ? `No more games for ${follow}.` : 'Every game has been played.'} />
                )}
                {tab === 'results' && (
                  <RoundList fixtures={results} names={names} highlight={follow} newestFirst empty={follow ? `No results for ${follow} yet.` : 'Results appear here as each game ends.'} />
                )}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
