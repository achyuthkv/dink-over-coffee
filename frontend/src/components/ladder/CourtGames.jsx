import { useState } from 'react'
import { groupLabel } from '../../lib/stages.js'
import { courtsOf, courtQueue, byRound, waitingOn } from '../../lib/courts.js'
import { GameCard } from './parts.jsx'

// The court a scorer is following, remembered on the phone per event.
export function useCourtChoice(eventId) {
  const key = `ladder-court-${eventId}`
  const [court, setState] = useState(() => {
    try { const v = Number(localStorage.getItem(key)); return v > 0 ? v : 0 } catch { return 0 }
  })
  const set = (c) => { setState(c); try { localStorage.setItem(key, String(c)) } catch { /* private mode */ } }
  return [court, set]
}

// Scoring on a phone, by court: pick a court (or All), see the game on
// it now as a big card, and everything else folded away as compact rows,
// so the game you want is never more than a tap or two down the page.
//
//   court / setCourt   the court shown (0 = all courts). Leave setCourt
//                      out to fix the court (a court's own scoring link).
//   onScore(f)         tap an unscored game; leave out to make them read-only.
//   onEdit(f)          tap a scored game; leave out to make them read-only.
//   timeOf(round)      optional clock time for a round heading.
//   sitOuts            optional Map round -> names sitting out.
//   doneHint           text beside the Done count.
export default function CourtGames({ fixtures, names, court = 0, setCourt, onScore, onEdit, timeOf, sitOuts, doneHint }) {
  const courts = courtsOf(fixtures)
  const active = courts.includes(court) ? [court] : courts
  const { now, upNext, done } = courtQueue(fixtures, active)
  const allScored = (c) => !fixtures.some(f => f.court === c && f.status !== 'completed')
  const n = (id) => names.get(id) || 'Player'
  const nowRounds = [...new Set(now.map(f => f.round))]
  const r = nowRounds.length === 1 ? nowRounds[0] : null

  return (
    <div>
      {setCourt && courts.length > 1 && (
        <div className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none]">
          <div className="flex gap-2" role="group" aria-label="Court">
            <Chip on={!courts.includes(court)} onClick={() => setCourt(0)}>All</Chip>
            {courts.map(c => (
              <Chip key={c} on={court === c} onClick={() => setCourt(c)} label={allScored(c) ? `Court ${c}, all scored` : undefined}>
                {allScored(c) && <span aria-hidden="true">✓ </span>}Court {c}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {now.length > 0 ? (
        <section className="mt-5" aria-label="On court now">
          <h3 className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="text-sm font-extrabold uppercase tracking-[0.1em] text-primary">
              On court now
              {r != null && <span className="text-secondary"> · Round {r}</span>}
            </span>
            {r != null && timeOf?.(r) && <span className="text-sm font-semibold text-muted">about {timeOf(r)}</span>}
          </h3>
          {r != null && sitOuts?.get(r)?.length > 0 && <p className="-mt-1 mb-2.5 text-sm text-muted">Sitting out: {sitOuts.get(r).join(', ')}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {now.map(f => {
              const wait = waitingOn(f, fixtures)
              const inner = (
                <>
                  <GameCard fixture={f} names={names} cta={onScore ? (r == null ? 'Score' : 'Tap to score') : null} round={r == null ? f.round : null} />
                  {wait && (
                    <p className="mx-2 mt-2 rounded-2xl bg-surface-alt px-4 py-2 text-sm font-semibold text-secondary">
                      Waiting for {wait.players.map(n).join(', ')} to finish on Court {wait.courts.join(' & ')}
                    </p>
                  )}
                </>
              )
              if (!onScore) return <div key={f.id}>{inner}</div>
              return (
                <button key={f.id} type="button" className="rounded-[24px] text-left" onClick={() => onScore(f)}
                  aria-label={`Enter score, round ${f.round} court ${f.court}`}>
                  {inner}
                </button>
              )
            })}
          </div>
        </section>
      ) : (
        <p className="card mt-5 text-center text-[15px] text-muted">
          {done.length ? (active.length === 1 ? `Every game on Court ${active[0]} is scored.` : 'Every game is scored.') : 'No games yet.'}
        </p>
      )}

      {upNext.length > 0 && (
        <Fold title="Up next" count={`${upNext.length} game${upNext.length === 1 ? '' : 's'}`}>
          <Stack list={upNext} names={names} onTap={onScore} sitOuts={sitOuts} timeOf={timeOf} flat={active.length === 1} />
        </Fold>
      )}

      {done.length > 0 && (
        <Fold title="Done" count={`${done.length}${doneHint ? ` · ${doneHint}` : ''}`}>
          <Stack list={done} names={names} onTap={onEdit} flat={active.length === 1} />
        </Fold>
      )}
    </div>
  )
}

function Chip({ on, onClick, label, children }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} onClick={onClick}
      className={`min-h-[44px] flex-none whitespace-nowrap rounded-full border-[1.5px] px-4 text-[15px] font-extrabold transition ${on ? 'border-transparent bg-interactive text-inverse' : 'border-border text-primary hover:border-border-strong'}`}>
      {children}
    </button>
  )
}

function Fold({ title, count, children }) {
  return (
    <details className="group mt-4">
      <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-1 [&::-webkit-details-marker]:hidden">
        <span className="text-sm font-extrabold uppercase tracking-[0.1em] text-primary">{title}</span>
        <span className="flex items-center gap-2 text-sm font-semibold text-muted">
          {count}
          <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-border text-primary transition group-open:rotate-180">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
          </span>
        </span>
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  )
}

// Games stacked under small round headings, one compact row each: about
// a third of the height of a full card. With one court there's one game a
// round, so `flat` drops the headings and puts the round in each row.
function Stack({ list, names, onTap, sitOuts, timeOf, flat }) {
  if (flat) {
    return (
      <ul className="overflow-hidden rounded-[20px] border-[1.5px] border-border bg-surface">
        {list.map(f => <li key={f.id} className="border-b border-border last:border-0"><ScoreRow fixture={f} names={names} onTap={onTap} showRound /></li>)}
      </ul>
    )
  }
  return (
    <div className="space-y-3">
      {byRound(list).map(([round, games]) => (
        <section key={`${round}-${games[0].id}`} aria-label={`Round ${round}`}>
          <h4 className="mb-1.5 ml-1 flex flex-wrap items-baseline gap-x-2 text-xs font-extrabold uppercase tracking-[0.1em] text-muted">
            Round {round}
            {timeOf?.(round) && <span className="font-semibold normal-case tracking-normal">about {timeOf(round)}</span>}
          </h4>
          <ul className="overflow-hidden rounded-[20px] border-[1.5px] border-border bg-surface">
            {games.map(f => <li key={f.id} className="border-b border-border last:border-0"><ScoreRow fixture={f} names={names} onTap={onTap} /></li>)}
          </ul>
          {sitOuts?.get(round)?.length > 0 && <p className="ml-1 mt-1.5 text-xs text-muted">Sitting out: {sitOuts.get(round).join(', ')}</p>}
        </section>
      ))}
    </div>
  )
}

// A compact game row: a small label line (court, stage, Edit), then each
// side on its own line with full names. Names wrap rather than cut off,
// so a partner's name is always readable on a phone.
export function ScoreRow({ fixture: f, names, onTap, showRound }) {
  const n = (id) => names.get(id) || 'Player'
  const done = f.status === 'completed'
  const aWon = done && f.score_a > f.score_b
  const bWon = done && f.score_b > f.score_a
  const side = (x, y) => (y ? `${n(x)} & ${n(y)}` : n(x))
  const line = (x, y, score, won, lost) => (
    <span className="flex items-start justify-between gap-3">
      <span className={`min-w-0 text-[15px] leading-snug [overflow-wrap:anywhere] ${won ? 'font-extrabold text-primary' : lost ? 'font-semibold text-muted' : 'font-semibold text-primary'}`}>
        {n(x)}{y && <><span className="font-normal text-muted"> &amp; </span>{n(y)}</>}
      </span>
      {done && <span className={`shrink-0 text-lg font-black leading-snug tabular-nums ${won ? 'text-primary' : 'text-muted'}`}>{score}</span>}
    </span>
  )
  const tag = [groupLabel(f), showRound ? `Round ${f.round}` : null, `Court ${f.court}`].filter(Boolean).join(' · ')
  const body = (
    <>
      <span className="mb-1.5 flex items-center justify-between gap-3">
        <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-secondary">{tag}</span>
        {onTap && <span className="shrink-0 text-xs font-bold text-secondary underline underline-offset-4">{done ? 'Edit' : 'Score'}</span>}
      </span>
      <span className="block space-y-1">
        {line(f.a1, f.a2, f.score_a, aWon, bWon)}
        {line(f.b1, f.b2, f.score_b, bWon, aWon)}
      </span>
    </>
  )
  const cls = 'block w-full px-4 py-3 text-left'
  if (!onTap) return <div className={cls}>{body}</div>
  return (
    <button type="button" onClick={() => onTap(f)} className={`${cls} transition hover:bg-surface-alt active:bg-surface-alt`}
      aria-label={`${tag}, round ${f.round}: ${side(f.a1, f.a2)} versus ${side(f.b1, f.b2)}. ${done ? `${f.score_a} to ${f.score_b}. Tap to edit.` : 'Tap to enter the score.'}`}>
      {body}
    </button>
  )
}
