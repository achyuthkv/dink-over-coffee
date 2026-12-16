import { useEffect, useMemo, useRef, useState } from 'react'
import SiteLink from './SiteLink.jsx'
import { playladderHome } from '../lib/site.js'
import { Link } from 'react-router-dom'
import { DOC_COMMUNITY } from '../lib/communities.js'
import { supabase } from '../supabase.js'
import { computeLadderStandings, currentRound } from '../lib/ladder.js'
import { useLadder, namesOf, fmtEventDate, RoundList, StandingsTable, Podium, GameCard } from './ladder/parts.jsx'
import { LoadingNote, Skeleton } from './brand.jsx'
import { renderLadderCard } from '../lib/shareImage.js'
import { FORMATS } from '../lib/formats.js'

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
  const [others, setOthers] = useState([])

  // Other clubs' live events: a short list of links to their own event
  // pages, kept below ours so this page stays our members' scoreboard.
  async function loadOthers() {
    const { data, error } = await supabase
      .from('ladder_events')
      .select('id, name, format, is_dupr, venue, communities!inner(slug, name, city, status), ladder_players(count)')
      .eq('status', 'live')
      .eq('communities.status', 'approved')
      .neq('communities.slug', DOC_COMMUNITY)
      .order('created_at', { ascending: false })
      .limit(6)
    setOthers(error ? [] : data || [])
  }

  async function load() {
    loadOthers()
    const { data, error } = await supabase
      .from('ladder_events')
      .select('*, communities!inner(slug)')
      .eq('communities.slug', DOC_COMMUNITY)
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
    const empty = (
      <div className="overflow-hidden rounded-[28px] border-[1.5px] border-border bg-surface">
        <img src="/photos/paddle-hit.jpg" alt="" className="aspect-[16/9] w-full object-cover" />
        <div className="px-6 py-6 text-center">
          <p className="hand -rotate-2 text-[1.9rem] text-coffee">warming up for the next one</p>
          <h1 className="mt-1 heading-md text-primary">{others.length ? 'No Dink Over Coffee ladder on right now' : 'Nothing live right now'}</h1>
          <p className="mt-2 text-[15px] leading-7 text-muted">Fixtures, scores and the points table show up here on our ladder days. Meanwhile, there&apos;s a session this week.</p>
          <Link to="/events" className="btn-primary mt-5">Book a session</Link>
        </div>
      </div>
    )
    return others.length ? <div className="space-y-10">{empty}<OtherClubsLive events={others} /></div> : empty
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
      {others.length > 0 && <OtherClubsLive events={others} className="border-t-[1.5px] border-border pt-8" />}
    </div>
  )
}

function OtherClubsLive({ events, className = '' }) {
  return (
    <section aria-labelledby="other-clubs" className={className}>
      <p className="eyebrow text-secondary">Playladder</p>
      <h2 id="other-clubs" className="heading-md mt-1 text-primary">Live at other clubs</h2>
      <p className="mt-1 text-sm text-muted">Groups running their ladders on Dink Over Coffee.</p>
      <div className="mt-4 grid gap-3">
        {events.map(e => {
          const club = e.communities
          const count = e.ladder_players?.[0]?.count ?? 0
          return (
            <Link key={e.id} to={`/c/${club.slug}/${e.id}`} className="card flex items-center justify-between gap-3 transition hover:border-border-strong">
              <span className="min-w-0">
                <span className="block truncate text-xs font-extrabold uppercase tracking-[0.08em] text-secondary">{club.name}{club.city ? ` · ${club.city}` : ''}</span>
                <span className="mt-0.5 block truncate text-[15px] font-extrabold text-primary">{e.name}</span>
                <span className="mt-0.5 block truncate text-sm text-muted">{[FORMATS[e.format]?.short, e.is_dupr ? 'DUPR' : null, `${count} players`].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-lime px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-lime"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" />Live</span>
            </Link>
          )
        })}
      </div>
      <p className="mt-4 text-sm text-muted">Run one for your group? <SiteLink to={playladderHome()} className="font-bold text-secondary underline underline-offset-4">See Playladder</SiteLink></p>
    </section>
  )
}

const TABS = [['table', 'Table'], ['fixtures', 'Fixtures'], ['results', 'Results']]

function LadderLive({ event }) {
  const { players, fixtures, loading, error } = useLadder(event.id)
  const [tab, setTab] = useState('table')
  const [sharing, setSharing] = useState(false)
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
        <p className="mt-1 text-sm text-muted">{[event.is_dupr ? 'DUPR' : null, FORMATS[event.format]?.label].filter(Boolean).join(' · ')}</p>
        {!loading && anyScores && (
          <button type="button" onClick={() => setSharing(true)} className="btn-ghost mt-4 inline-flex min-h-[44px] items-center gap-2">
            <ShareIcon /> {final ? 'Share results' : 'Share standings'}
          </button>
        )}
      </header>
      {sharing && (
        <ShareSheet onClose={() => setSharing(false)} event={event} rows={rows} final={final}
          progress={nowRound ? `Round ${nowRound} of ${totalRounds}` : null} />
      )}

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

          {final && anyScores && (
            <div>
              <Podium rows={rows} final />
              <Link to="/fame" className="mt-3 inline-block text-sm font-bold text-primary underline underline-offset-4">See every week on the wall of fame</Link>
            </div>
          )}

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

function ShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  )
}

const LIVE_URL = 'https://www.dinkovercoffee.com/live'

// Makes the results card, shows it, then shares on a second tap — iOS only
// allows the share menu straight after a tap, not after async work.
function ShareSheet({ event, rows, final, progress, onClose }) {
  const [img, setImg] = useState(null) // { url, file }
  const [err, setErr] = useState(null)
  const [copied, setCopied] = useState(false)
  const closeRef = useRef(null)

  useEffect(() => {
    let url
    let cancelled = false
    renderLadderCard({ event, rows, final, progress, dateLabel: fmtEventDate(event.event_date) })
      .then(blob => {
        if (cancelled) return
        const slug = event.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ladder'
        const file = new File([blob], `${slug}-${final ? 'results' : 'standings'}.png`, { type: 'image/png' })
        url = URL.createObjectURL(blob)
        setImg({ url, file })
      })
      .catch(() => { if (!cancelled) setErr('Couldn’t make the image on this device.') })
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url) }
    // Snapshot when the sheet opens; live updates don't redraw it.
  }, [])

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  const text = `${event.name} — ${final ? 'final results' : 'live standings'} 🏓 ${LIVE_URL}`
  const canShareFile = !!img && typeof navigator.canShare === 'function' && navigator.canShare({ files: [img.file] })

  async function share() {
    try {
      await navigator.share({ files: [img.file], text })
    } catch (e) {
      if (e?.name !== 'AbortError') setErr('Sharing didn’t work here. Save the image and post it instead.')
    }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(LIVE_URL); setCopied(true); setTimeout(() => setCopied(false), 2000) }
    catch { setErr(`Copy didn’t work. The link is ${LIVE_URL}`) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-5" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="share-title"
        className="animate-sheet-up max-h-[94vh] w-full overflow-y-auto rounded-t-[28px] bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:max-w-md sm:rounded-[28px]"
        onClick={e => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="eyebrow text-secondary">{final ? 'Final results' : 'Standings so far'}</p>
            <h2 id="share-title" className="heading-md text-primary">Share the table</h2>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="grid h-11 w-11 place-items-center rounded-full border-[1.5px] border-border text-xl text-muted">×</button>
        </div>
        <div className="mx-auto aspect-[4/5] w-full max-w-[300px] overflow-hidden rounded-2xl border-[1.5px] border-border bg-bg">
          {img
            ? <img src={img.url} alt={`${event.name} ${final ? 'results' : 'standings'} card`} className="h-full w-full object-cover" />
            : !err && <Skeleton className="h-full w-full" />}
        </div>
        {err && <p role="alert" className="mt-3 text-center text-sm font-semibold text-error">{err}</p>}
        <div className="mt-5 grid gap-3">
          {canShareFile && (
            <button type="button" className="btn-primary min-h-[56px] w-full text-lg" onClick={share}>Share image</button>
          )}
          {img && (
            <a href={img.url} download={img.file.name} className={`${canShareFile ? 'btn-ghost' : 'btn-primary'} min-h-[52px] w-full text-center`}>Save image</a>
          )}
          <button type="button" className="btn-ghost min-h-[52px] w-full" onClick={copy}>{copied ? 'Link copied ✓' : 'Copy link to live page'}</button>
        </div>
      </div>
    </div>
  )
}
