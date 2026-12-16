import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../supabase.js'
import { groupLabel } from '../../lib/stages.js'

// Pieces shared by the public Live page and the admin ladder screen.
// Live and score views are "clarity first" (docs/design-principles.md):
// big tabular numbers, plain cards, no decoration.

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function fmtEventDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return ''
  const d = new Date(date + 'T00:00:00')
  return `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`
}

// Roster and fixtures for one ladder, kept live with Supabase Realtime.
export function useLadder(eventId) {
  const [players, setPlayers] = useState([])
  const [fixtures, setFixtures] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const reload = useCallback(async () => {
    if (!eventId) return
    const [p, f] = await Promise.all([
      supabase.from('ladder_players').select('*').eq('event_id', eventId).order('sort_order').order('created_at'),
      supabase.from('ladder_fixtures').select('*').eq('event_id', eventId).order('round').order('court')
    ])
    if (p.error || f.error) setError((p.error || f.error).message)
    else { setPlayers(p.data || []); setFixtures(f.data || []); setError(null) }
    setLoading(false)
  }, [eventId])

  useEffect(() => {
    setLoading(true)
    reload()
    if (!eventId) return
    const channel = supabase
      .channel(`ladder-${eventId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ladder_fixtures', filter: `event_id=eq.${eventId}` }, reload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ladder_players', filter: `event_id=eq.${eventId}` }, reload)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [eventId, reload])

  return { players, fixtures, loading, error, reload }
}

export function namesOf(players) {
  return new Map(players.map(p => [p.id, p.name]))
}

function Side({ names, score, won, dim, highlight }) {
  return (
    <div className={`flex items-center justify-between gap-3 ${dim ? 'opacity-60' : ''}`}>
      <p className={`min-w-0 text-[15px] leading-snug ${won ? 'font-extrabold text-primary' : 'font-semibold text-primary'}`}>
        {names.map((n, i) => (
          <span key={i}>
            {i > 0 && <span className="text-muted font-normal"> &amp; </span>}
            <span className={highlight === n ? 'rounded-md bg-highlight px-1 text-on-lime' : ''}>{n}</span>
          </span>
        ))}
      </p>
      {score != null && (
        <span className={`shrink-0 text-[1.75rem] font-black leading-none tabular-nums ${won ? 'text-primary' : 'text-muted'}`}>
          {score}
        </span>
      )}
    </div>
  )
}

// One game: court, the two sides (one player each in singles), and the
// score once it's in. A tie (allowed in Americano) bolds neither side.
// `cta` (e.g. "Enter score") marks an unscored card as tappable.
// `round` adds the round to the label, for lists that mix rounds.
export function GameCard({ fixture: f, names, highlight, live = false, cta, round }) {
  const n = (id) => names.get(id) || 'Player'
  const side = (x, y) => (y ? [n(x), n(y)] : [n(x)])
  const done = f.status === 'completed'
  const aWon = done && f.score_a > f.score_b
  const bWon = done && f.score_b > f.score_a
  return (
    <div className={`rounded-[24px] border-[1.5px] px-5 py-4 transition ${(live || cta) && !done ? 'border-border-strong bg-surface' : 'border-border bg-surface'} ${cta ? 'hover:bg-surface-alt' : ''}`}>
      <div className="mb-2.5 flex items-center justify-between">
        <span className="eyebrow text-secondary">{[groupLabel(f), round != null ? `Round ${round}` : null, `Court ${f.court}`].filter(Boolean).join(' · ')}</span>
        {done
          ? <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">Done</span>
          : cta ? <span className="inline-flex items-center gap-1 rounded-full bg-interactive px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-inverse">{cta}<span aria-hidden="true">›</span></span>
          : live && <span className="inline-flex items-center gap-1.5 rounded-full bg-lime px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-on-lime"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current motion-reduce:animate-none" />On court</span>}
      </div>
      <Side names={side(f.a1, f.a2)} score={done ? f.score_a : null} won={aWon} dim={bWon} highlight={highlight} />
      <div className="my-2 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">vs</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <Side names={side(f.b1, f.b2)} score={done ? f.score_b : null} won={bWon} dim={aWon} highlight={highlight} />
    </div>
  )
}

// One status system for events (Playladder): sign-ups open, live, draft,
// final. Lime appears only as the live dot.
export function StatusChip({ kind, children, className = '' }) {
  const look = {
    open: 'bg-mint text-on-mint',
    live: 'bg-block text-on-block shadow-[var(--block-edge)]',
    draft: 'bg-surface-alt text-muted',
    final: 'border-[1.5px] border-border text-muted'
  }[kind]
  const label = children ?? { open: 'Sign-ups open', live: 'Live', draft: 'Draft', final: 'Final' }[kind]
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold leading-none ${look} ${className}`}>
      {kind === 'live' && <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime motion-reduce:animate-none" />}
      {label}
    </span>
  )
}

// A game on one line: court, side A, the score, side B. Winners bold,
// losers muted, scores in tabular figures. Used by the compact RoundList.
function GameRow({ fixture: f, names, highlight, live }) {
  const n = (id) => names.get(id) || 'Player'
  const done = f.status === 'completed'
  const aWon = done && f.score_a > f.score_b
  const bWon = done && f.score_b > f.score_a
  const group = groupLabel(f)
  const side = (x, y, won, lost, align) => (
    <p className={`min-w-0 flex-1 text-[14px] leading-snug sm:text-[15px] ${align} ${won ? 'font-extrabold text-primary' : lost ? 'font-medium text-muted' : 'font-semibold text-primary'}`}>
      {(y ? [n(x), n(y)] : [n(x)]).map((name, i) => (
        <span key={i} className="block [overflow-wrap:anywhere]">
          <span className={highlight === name ? 'rounded-md bg-highlight px-1 text-on-lime' : ''}>{name}</span>
        </span>
      ))}
    </p>
  )
  return (
    <li className="flex items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
      <span className="w-6 shrink-0 sm:w-8 text-xs font-bold tabular-nums text-muted" title={[group, `Court ${f.court}`].filter(Boolean).join(' · ')}>
        C{f.court}{group && <span className="block font-semibold">{group.replace('Group ', '')}</span>}
      </span>
      {side(f.a1, f.a2, aWon, bWon, 'text-right')}
      <span className="w-[3.75rem] shrink-0 text-center sm:w-[4.5rem]">
        {done
          ? <span className="text-base font-black sm:text-lg tabular-nums text-primary">{f.score_a}<span className="px-0.5 text-muted">–</span>{f.score_b}</span>
          : live
            ? <span className="inline-flex items-center gap-1.5 text-xs font-bold text-secondary"><span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-lime ring-2 ring-block/15 motion-reduce:animate-none" />On court</span>
            : <span className="text-xs font-semibold text-muted">vs</span>}
      </span>
      {side(f.b1, f.b2, bWon, aWon, 'text-left')}
    </li>
  )
}

function CompactRound({ r, games, names, highlight, live, now, out, time, open }) {
  const head = (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="text-[15px] font-extrabold text-primary">Round {r}</span>
      {games.some(f => f.stage === 'final') && <span className="text-sm font-bold text-secondary">Final</span>}
      {now && <StatusChip kind="live">Now</StatusChip>}
      {time && <span className="text-sm text-muted">about {time}</span>}
    </span>
  )
  const body = (
    <>
      {out?.length > 0 && (
        <p className="px-4 pb-2 text-xs text-muted">
          Sitting out: {out.map((n, i) => (
            <span key={n}>{i > 0 && ', '}<span className={highlight === n ? 'rounded bg-highlight px-1 font-bold text-on-lime' : ''}>{n}</span></span>
          ))}
        </p>
      )}
      <ul className="divide-y divide-border border-t border-border">
        {games.map(f => <GameRow key={f.id} fixture={f} names={names} highlight={highlight} live={live && f.status !== 'completed'} />)}
      </ul>
    </>
  )
  if (open) {
    return (
      <section aria-label={`Round ${r}`} className="overflow-hidden rounded-[20px] border-[1.5px] border-border bg-surface">
        <div className="px-4 pb-2 pt-3">{head}</div>
        {body}
      </section>
    )
  }
  return (
    <details className="group overflow-hidden rounded-[20px] border-[1.5px] border-border bg-surface">
      <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="flex flex-wrap items-center gap-x-2">{head}<span className="text-sm text-muted">· {games.length} {games.length === 1 ? 'game' : 'games'}</span></span>
        <svg aria-hidden="true" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" className="shrink-0 text-muted transition group-open:rotate-90"><path d="m9 6 6 6-6 6" /></svg>
      </summary>
      {body}
    </details>
  )
}

// Games grouped under "Round N" headings. `compact` (Playladder) puts each
// game on one line, and while play is on folds the rounds before the
// current one.
export function RoundList({ fixtures, names, highlight, liveRound, newestFirst = false, empty, sitOuts, timeOf, compact = false }) {
  const rounds = [...new Set(fixtures.map(f => f.round))].sort((a, b) => newestFirst ? b - a : a - b)
  if (!rounds.length) return <p className="card text-center text-[15px] text-muted">{empty}</p>
  if (compact) {
    return (
      <div className="space-y-3">
        {rounds.map(r => (
          <CompactRound key={r} r={r} games={fixtures.filter(f => f.round === r)} names={names} highlight={highlight}
            live={r === liveRound} now={r === liveRound} out={sitOuts?.get(r)} time={timeOf?.(r)}
            open={liveRound == null || r >= liveRound} />
        ))}
      </div>
    )
  }
  return (
    <div className="space-y-6">
      {rounds.map(r => (
        <section key={r} aria-label={`Round ${r}`}>
          <h3 className="mb-2.5 flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.1em] text-primary">
            Round {r}
            {fixtures.some(f => f.round === r && f.stage === 'final') && <span className="text-secondary">· Final</span>}
            {r === liveRound && <span className="text-[11px] tracking-[0.08em] text-secondary">· now</span>}
            {timeOf?.(r) && <span className="font-semibold normal-case tracking-normal text-muted">about {timeOf(r)}</span>}
          </h3>
          {sitOuts?.get(r)?.length > 0 && (
            <p className="-mt-1 mb-2.5 text-sm text-muted">
              Sitting out: {sitOuts.get(r).map((n, i) => (
                <span key={n}>{i > 0 && ', '}<span className={highlight === n ? 'rounded-md bg-highlight px-1 font-bold text-on-lime' : ''}>{n}</span></span>
              ))}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {fixtures.filter(f => f.round === r).map(f => (
              <GameCard key={f.id} fixture={f} names={names} highlight={highlight} live={r === liveRound && f.status !== 'completed'} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

// The points table. Highlights a followed player. `rankBy` adds the
// column a format is ranked on: total points (Americano) or court points
// (King of the Court).
export function StandingsTable({ rows, highlight, rankBy = 'wins', unit = 'Player', marks }) {
  const perGame = rows.some(r => r.avg != null)
  const extra = rankBy === 'points' ? { key: 'pf', abbr: 'Pts', title: 'Points scored' }
    : rankBy === 'court' ? { key: 'courtPts', abbr: 'CP', title: 'Court points' } : null
  return (
    <div className="overflow-hidden rounded-[28px] border-[1.5px] border-border bg-surface">
      <table className="w-full text-left tabular-nums">
        <caption className="sr-only">Points table: games played, won, lost and point difference</caption>
        <thead>
          <tr className="border-b-[1.5px] border-border text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
            <th scope="col" className="py-3 pl-5 pr-2 w-10">#</th>
            <th scope="col" className="py-3 pr-2">{unit}</th>
            {perGame && <th scope="col" className="py-3 px-2 text-center"><abbr title={rankBy === 'points' ? 'Points per game' : 'Wins per game'} className="no-underline">Avg</abbr></th>}
            {extra && <th scope="col" className="py-3 px-2 text-center"><abbr title={extra.title} className="no-underline">{extra.abbr}</abbr></th>}
            <th scope="col" className="py-3 px-2 text-center"><abbr title="Played" className="no-underline">P</abbr></th>
            <th scope="col" className="py-3 px-2 text-center"><abbr title="Won" className="no-underline">W</abbr></th>
            <th scope="col" className="py-3 px-2 text-center"><abbr title="Lost" className="no-underline">L</abbr></th>
            <th scope="col" className="py-3 pl-2 pr-5 text-right"><abbr title="Point difference" className="no-underline">+/−</abbr></th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const me = highlight && r.name === highlight
            return (
              <tr key={r.id} className={`border-b border-border last:border-0 ${me ? 'bg-highlight/40 dark:bg-highlight/10 [.pl.dark_&]:bg-highlight/20' : ''}`}>
                <td className="py-3 pl-5 pr-2 text-sm font-bold text-muted">{r.rank}</td>
                <th scope="row" className="py-3 pr-2 text-[15px] font-bold text-primary">
                  {r.name}
                  {marks?.get(r.id) && <span className={`ml-2 whitespace-nowrap rounded-full px-2 py-0.5 align-middle text-[10px] font-extrabold uppercase tracking-[0.08em] ${marks.get(r.id) === 'Final' ? 'bg-lime text-on-lime' : 'bg-mint text-on-mint'}`}>{marks.get(r.id)}</span>}
                </th>
                {perGame && <td className="py-3 px-2 text-center text-[15px] font-extrabold text-primary">{r.avg}</td>}
                {extra && <td className="py-3 px-2 text-center text-[15px] font-extrabold text-primary">{r[extra.key]}</td>}
                <td className="py-3 px-2 text-center text-sm text-muted">{r.played}</td>
                <td className={`py-3 px-2 text-center ${extra ? 'text-sm text-muted' : 'text-[15px] font-extrabold text-primary'}`}>{r.won}</td>
                <td className="py-3 px-2 text-center text-sm text-muted">{r.lost}</td>
                <td className={`py-3 pl-2 pr-5 text-right text-sm font-bold ${r.pd > 0 ? 'text-secondary' : r.pd < 0 ? 'text-error [.pl_&]:text-muted' : 'text-muted'}`}>
                  {r.pd > 0 ? `+${r.pd}` : r.pd < 0 ? `−${Math.abs(r.pd)}` : '0'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// Top three as a podium: 2nd · 1st · 3rd, 1st standing tallest.
// On Playladder (`.pl`) the champion is lime in light and dark, 2nd mint,
// 3rd outlined; `note={false}` drops the handwritten aside, which is the
// Dink Over Coffee voice.
export function Podium({ rows, final, rankBy = 'wins', title = 'king / queen of the court', note = true }) {
  const top = rows.filter(r => r.played > 0).slice(0, 3)
  if (!top.length) return null
  const place = ['1st', '2nd', '3rd']
  const step = [
    'order-2 bg-block text-on-block on-block shadow-[var(--block-edge)] pt-5 pb-8 dark:bg-lime dark:text-on-lime [.pl_&]:bg-lime [.pl_&]:text-on-lime [.pl_&]:shadow-none',
    'order-1 bg-mint text-on-mint mt-5',
    'order-3 bg-surface-alt text-primary mt-9 [.pl_&]:bg-transparent [.pl_&]:shadow-[inset_0_0_0_1.5px_rgb(var(--color-border-strong)/0.35)]'
  ]
  return (
    <section aria-label={final ? 'Podium' : 'Leaders so far'}>
      <h2 className="heading-md text-primary">{final ? 'The podium' : 'Leading so far'}</h2>
      {final && note && <p className="hand -rotate-2 text-[1.7rem] text-coffee">long live the court</p>}
      {final && top[0] && <p className="mt-1 text-[15px] text-muted"><strong className="text-primary">{top[0].name}</strong> is {title}.</p>}
      <ol className="mt-3 grid grid-cols-3 items-start gap-2 sm:gap-3">
        {top.map((r, i) => (
          <li key={r.id} className={`min-w-0 rounded-[24px] px-3 py-4 text-center sm:rounded-[28px] sm:px-5 ${step[i]}`}>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] opacity-80">{place[i]}</p>
            <p className={`mt-1 break-words font-black leading-tight [overflow-wrap:anywhere] ${i === 0 ? 'text-base sm:text-[1.6rem]' : 'text-sm sm:text-xl'}`}>{r.name}</p>
            <p className="mt-1.5 text-xs font-semibold tabular-nums opacity-85 sm:text-sm">
              {rankBy === 'points' ? `${r.pf} pts` : rankBy === 'court' ? `${r.courtPts} CP · ${r.won}–${r.lost}` : `${r.won}–${r.lost} · ${r.pd > 0 ? `+${r.pd}` : r.pd}`}
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}
