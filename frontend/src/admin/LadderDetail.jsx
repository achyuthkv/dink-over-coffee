import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../supabase.js'
import {
  generateFixtures, scheduleStats, suggestRounds, roundsForFullRotation, gamesPerRound,
  computeLadderStandings, currentRound, scoreError
} from '../lib/ladder.js'
import { useLadder, namesOf, fmtEventDate, StandingsTable } from '../components/ladder/parts.jsx'
import { AdminShell, STATUS, importEntries } from './Ladders.jsx'
import { FAME_BUCKET, famePhotoUrl, shrinkPhoto } from '../lib/photo.js'

const MINUTES_PER_ROUND = 15
const label = 'mb-1.5 ml-4 block text-xs font-bold uppercase tracking-[0.08em] text-muted'

function Step({ n, title, done, children, right }) {
  return (
    <section className="card">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 text-lg font-extrabold tracking-tight text-primary">
          {n != null && (
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-black ${done ? 'bg-lime text-on-lime' : 'border-[1.5px] border-border-strong text-primary'}`}>
              {done ? '✓' : n}
            </span>
          )}
          {title}
        </h2>
        {right}
      </div>
      {children}
    </section>
  )
}

export default function LadderDetail({ eventId, onBack }) {
  const [event, setEvent] = useState(null)
  const { players, fixtures, loading, reload } = useLadder(eventId)
  const [msg, setMsg] = useState(null) // { kind: 'error' | 'ok', text }

  async function loadEvent() {
    const { data } = await supabase.from('ladder_events').select('*').eq('id', eventId).single()
    setEvent(data)
  }
  useEffect(() => { loadEvent() }, [eventId])

  async function patchEvent(patch) {
    const { data, error } = await supabase.from('ladder_events').update(patch).eq('id', eventId).select('*').single()
    if (error) { setMsg({ kind: 'error', text: error.message }); return false }
    setEvent(data); setMsg(null); return true
  }

  const names = useMemo(() => namesOf(players), [players])
  const rows = useMemo(() => computeLadderStandings(players, fixtures), [players, fixtures])

  if (!event || loading) {
    return <AdminShell title="Ladder" onBack={onBack}><p className="text-center text-sm text-muted">Loading…</p></AdminShell>
  }

  const locked = event.fixtures_locked
  const hasFixtures = fixtures.length > 0
  const scored = fixtures.filter(f => f.status === 'completed').length

  return (
    <AdminShell title={event.name} onBack={onBack} wide>
      <p className="-mt-4 mb-5 ml-14 text-sm text-muted">
        {[fmtEventDate(event.event_date), event.venue].filter(Boolean).join(' · ')}
      </p>

      {msg && (
        <div role={msg.kind === 'error' ? 'alert' : 'status'} className={`mb-4 rounded-3xl px-5 py-3 text-sm font-semibold ${msg.kind === 'error' ? 'bg-error/10 text-error' : 'bg-mint text-on-mint'}`}>
          {msg.text}
        </div>
      )}

      {/* Visibility */}
      <div className="mb-4 grid grid-cols-3 gap-2" role="group" aria-label="Who can see this ladder">
        {Object.entries(STATUS).map(([id, s]) => (
          <button key={id} type="button" aria-pressed={event.status === id} onClick={() => patchEvent({ status: id })}
            className={`rounded-3xl border-[1.5px] px-3 py-3 text-left transition ${event.status === id ? 'border-transparent bg-interactive text-inverse' : 'border-border text-primary hover:border-border-strong'}`}>
            <span className="block text-sm font-extrabold uppercase tracking-[0.08em]">{s.label}</span>
            <span className={`mt-0.5 block text-xs ${event.status === id ? 'opacity-80' : 'text-muted'}`}>{s.hint}</span>
          </button>
        ))}
      </div>

      {locked ? (
        // Match day: scores first, setup folded away.
        <div className="space-y-4">
          <LockBar event={event} hasFixtures={hasFixtures} scored={scored} patchEvent={patchEvent} />
          <Scores fixtures={fixtures} names={names} locked />
          {scored > 0 && (
            <section>
              <h2 className="mb-3 mt-8 heading-md text-primary">Points table</h2>
              <StandingsTable rows={rows} />
            </section>
          )}
          <details className="group mt-6">
            <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between rounded-full border-[1.5px] border-border px-5 text-sm font-extrabold uppercase tracking-[0.08em] text-primary">
              Roster &amp; draw <span aria-hidden="true" className="transition group-open:rotate-180">⌄</span>
            </summary>
            <div className="mt-4 space-y-4">
              <Roster event={event} players={players} fixtures={fixtures} locked reload={reload} setMsg={setMsg} />
              <Draw event={event} players={players} fixtures={fixtures} locked reload={reload} setMsg={setMsg} patchEvent={patchEvent} />
            </div>
          </details>
        </div>
      ) : (
        <div className="space-y-4">
          <Roster n={1} event={event} players={players} fixtures={fixtures} locked={false} reload={reload} setMsg={setMsg} />
          <Draw n={2} event={event} players={players} fixtures={fixtures} locked={false} reload={reload} setMsg={setMsg} patchEvent={patchEvent} />
          <Step n={3} title="Lock fixtures" done={false}>
            <LockBar event={event} hasFixtures={hasFixtures} scored={scored} patchEvent={patchEvent} />
          </Step>
          <Scores n={4} fixtures={fixtures} names={names} locked={false} />
          {scored > 0 && (
            <section>
              <h2 className="mb-3 mt-8 heading-md text-primary">Points table</h2>
              <StandingsTable rows={rows} />
            </section>
          )}
        </div>
      )}
      {event.status === 'completed' && <PodiumPhoto event={event} patchEvent={patchEvent} setMsg={setMsg} />}
      <div>
        <Extras event={event} players={players} fixtures={fixtures} locked={locked} setMsg={setMsg} onDeleted={onBack} />
      </div>
    </AdminShell>
  )
}

// ── 1. Roster ───────────────────────────────────────────────────────────
function Roster({ n, event, players, fixtures, locked, reload, setMsg }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const inFixtures = useMemo(() => new Set(fixtures.flatMap(f => [f.a1, f.a2, f.b1, f.b2])), [fixtures])

  async function run(fn, ok) {
    setBusy(true)
    try { const r = await fn(); setMsg(ok ? { kind: 'ok', text: typeof ok === 'function' ? ok(r) : ok } : null); await reload() }
    catch (e) { setMsg({ kind: 'error', text: e.message }) }
    setBusy(false)
  }

  const add = () => run(async () => {
    const clean = name.trim().replace(/\s+/g, ' ')
    if (players.some(p => p.name.toLowerCase() === clean.toLowerCase())) throw new Error(`${clean} is already on the roster.`)
    const { error } = await supabase.from('ladder_players').insert({ event_id: event.id, name: clean, sort_order: players.length + 1 })
    if (error) throw error
    setName('')
  })

  const remove = (p) => run(async () => {
    if (inFixtures.has(p.id)) throw new Error(`${p.name} is in the fixtures. Regenerate the fixtures without them, or delete the fixtures first.`)
    const { error } = await supabase.from('ladder_players').delete().eq('id', p.id)
    if (error) throw error
  })

  const rename = (p) => {
    const next = window.prompt('Fix the spelling of this name', p.name)
    if (!next || next.trim() === p.name) return
    run(async () => {
      const { error } = await supabase.from('ladder_players').update({ name: next.trim().replace(/\s+/g, ' ') }).eq('id', p.id)
      if (error) throw error
    })
  }

  return (
    <Step n={n} title={`Roster · ${players.length}`} done={players.length >= 4}
      right={event.session_id && !locked && (
        <button disabled={busy} onClick={() => run(() => importEntries(event, players), (n) => n ? `Added ${n} from the session entries.` : 'Everyone from the session is already here.')}
          className="btn-ghost min-h-[40px] px-4 text-xs font-bold uppercase tracking-[0.08em]">Sync entries</button>
      )}>
      {players.length === 0 && <p className="text-[15px] text-muted">No one yet. Sync the session entries or add names below.</p>}
      <ul className="flex flex-wrap gap-2">
        {players.map(p => (
          <li key={p.id} className="inline-flex items-center rounded-full border-[1.5px] border-border bg-bg pl-4 text-sm font-semibold text-primary">
            <button type="button" onClick={() => rename(p)} className="py-2 hover:underline" title="Fix spelling">
              {p.name}{p.is_partner && <span className="ml-1 text-xs font-normal text-muted">(partner)</span>}
            </button>
            {!locked
              ? <button type="button" aria-label={`Remove ${p.name}`} onClick={() => remove(p)} className="ml-1 grid h-9 w-9 place-items-center rounded-full text-muted hover:text-error">✕</button>
              : <span className="w-4" />}
          </li>
        ))}
      </ul>
      {!locked ? (
        <form className="mt-4 flex gap-2" onSubmit={e => { e.preventDefault(); if (name.trim()) add() }}>
          <label htmlFor="add-player" className="sr-only">Add a player</label>
          <input id="add-player" className="input flex-1" placeholder="Add a walk-in player" value={name} onChange={e => setName(e.target.value)} />
          <button className="btn-primary shrink-0 px-6" disabled={busy || !name.trim()}>Add</button>
        </form>
      ) : (
        <p className="mt-4 text-sm text-muted">The roster is locked with the fixtures. Tap a name to fix its spelling.</p>
      )}
    </Step>
  )
}

// ── 2. Draw ─────────────────────────────────────────────────────────────
function Draw({ n: step, event, players, fixtures, locked, reload, setMsg, patchEvent }) {
  const n = players.length
  const [rounds, setRounds] = useState(() => suggestRounds(n, event.courts) || 1)
  const [seed, setSeed] = useState(1)
  const [preview, setPreview] = useState(null)
  const [saving, setSaving] = useState(false)
  const names = namesOf(players)
  const full = roundsForFullRotation(n, event.courts)
  const perRound = gamesPerRound(n, event.courts)
  const hasFixtures = fixtures.length > 0
  const savedRounds = fixtures.reduce((m, f) => Math.max(m, f.round), 0)

  useEffect(() => { setRounds(suggestRounds(n, event.courts) || 1); setPreview(null) }, [n, event.courts])

  function make(s = seed) {
    try {
      const f = generateFixtures(players.map(p => p.id), { courts: event.courts, rounds, seed: s })
      setPreview({ fixtures: f, stats: scheduleStats(players.map(p => p.id), f) })
      setMsg(null)
    } catch (e) { setMsg({ kind: 'error', text: e.message }) }
  }

  async function save() {
    const scored = fixtures.filter(f => f.status === 'completed').length
    if (hasFixtures && !window.confirm(`Replace the ${fixtures.length} saved fixtures${scored ? ` and the ${scored} scores already entered` : ''}?`)) return
    setSaving(true)
    try {
      if (hasFixtures) {
        const { error } = await supabase.from('ladder_fixtures').delete().eq('event_id', event.id)
        if (error) throw error
      }
      const { error } = await supabase.from('ladder_fixtures').insert(preview.fixtures.map(f => ({ ...f, event_id: event.id })))
      if (error) throw error
      setPreview(null)
      setMsg({ kind: 'ok', text: 'Fixtures saved. Lock them before you start entering scores.' })
      await reload()
    } catch (e) { setMsg({ kind: 'error', text: e.message }) }
    setSaving(false)
  }

  async function clearAll() {
    if (!window.confirm(`Delete all ${fixtures.length} fixtures and any scores?`)) return
    const { error } = await supabase.from('ladder_fixtures').delete().eq('event_id', event.id)
    if (error) setMsg({ kind: 'error', text: error.message })
    else { setMsg({ kind: 'ok', text: 'Fixtures deleted.' }); await reload() }
  }

  const s = preview?.stats
  return (
    <Step n={step} title="Fixtures" done={hasFixtures}>
      {hasFixtures && !preview && (
        <p className="mb-4 text-[15px] text-primary">
          <strong>{fixtures.length} games</strong> over {savedRounds} rounds on {event.courts} court{event.courts === 1 ? '' : 's'}.
          {locked && <span className="text-muted"> Locked — unlock below to change them.</span>}
        </p>
      )}

      {!locked && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className={label} id="draw-courts">Courts</p>
              <div className="flex gap-2" role="group" aria-labelledby="draw-courts">
                {[1, 2, 3, 4].map(c => (
                  <button key={c} type="button" aria-label={`${c} court${c === 1 ? '' : 's'}`} aria-pressed={event.courts === c} onClick={() => patchEvent({ courts: c })}
                    className={`min-h-[48px] flex-1 rounded-full border-[1.5px] text-base font-extrabold transition ${event.courts === c ? 'border-transparent bg-interactive text-inverse' : 'border-border text-primary hover:border-border-strong'}`}>{c}</button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="draw-rounds" className={label}>Rounds</label>
              <div className="flex items-center gap-2">
                <button type="button" aria-label="One round fewer" onClick={() => setRounds(r => Math.max(1, r - 1))} className="grid h-12 w-12 shrink-0 place-items-center rounded-full border-[1.5px] border-border text-xl font-bold text-primary">−</button>
                <input id="draw-rounds" inputMode="numeric" className="input text-center text-lg font-extrabold tabular-nums" value={rounds}
                  onChange={e => setRounds(Math.max(1, Math.min(60, parseInt(e.target.value || '1', 10) || 1)))} />
                <button type="button" aria-label="One round more" onClick={() => setRounds(r => Math.min(60, r + 1))} className="grid h-12 w-12 shrink-0 place-items-center rounded-full border-[1.5px] border-border text-xl font-bold text-primary">+</button>
              </div>
            </div>
          </div>
          <p className="ml-4 mt-2 text-xs leading-relaxed text-muted">
            {n < 4 ? 'Needs at least 4 players.' : <>
              {perRound} game{perRound === 1 ? '' : 's'} a round · about {Math.round(rounds * MINUTES_PER_ROUND / 60 * 10) / 10} h at {MINUTES_PER_ROUND} min a round.
              {' '}Everyone partners everyone once in {full} rounds.
            </>}
          </p>

          {!preview ? (
            <button className="btn-primary mt-5 w-full" disabled={n < 4} onClick={() => make()}>
              {hasFixtures ? 'Make a new draw' : 'Generate fixtures'}
            </button>
          ) : (
            <div className="mt-5 rounded-3xl bg-surface-alt p-5">
              <p className="eyebrow text-secondary">Preview — not saved yet</p>
              <ul className="mt-3 grid gap-1.5 text-sm text-primary sm:grid-cols-2">
                <li><strong>{s.gamesMin === s.gamesMax ? s.gamesMin : `${s.gamesMin}–${s.gamesMax}`}</strong> games each</li>
                <li><strong>{s.repeatPartners === 0 ? 'No' : s.repeatPartners}</strong> repeat partner{s.repeatPartners === 1 ? '' : 's'}</li>
                <li><strong>{s.distinctPartners}</strong> of {s.possiblePartners} possible pairs play together</li>
                <li><strong>{preview.fixtures.length}</strong> games over {rounds} rounds</li>
              </ul>
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-bold text-secondary">See every game</summary>
                <ol className="mt-2 space-y-1 text-sm text-primary">
                  {preview.fixtures.map(f => (
                    <li key={`${f.round}-${f.court}`} className="tabular-nums">
                      <span className="text-muted">R{f.round} · C{f.court}</span>{'  '}
                      {names.get(f.a1)} &amp; {names.get(f.a2)} <span className="text-muted">vs</span> {names.get(f.b1)} &amp; {names.get(f.b2)}
                    </li>
                  ))}
                </ol>
              </details>
              <div className="mt-4 space-y-2">
                <button className="btn-primary w-full" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save fixtures'}</button>
                <div className="flex gap-2">
                  <button className="btn-ghost min-h-[48px] flex-1 font-bold uppercase tracking-[0.08em]" onClick={() => { const next = seed + 1; setSeed(next); make(next) }}>Shuffle</button>
                  <button className="min-h-[48px] flex-1 text-sm font-bold text-muted underline underline-offset-4" onClick={() => setPreview(null)}>Cancel</button>
                </div>
              </div>
            </div>
          )}

          {hasFixtures && !preview && (
            <button onClick={clearAll} className="mt-3 w-full text-sm font-bold text-error underline underline-offset-4">Delete fixtures</button>
          )}
        </>
      )}
    </Step>
  )
}

// ── 3. Lock ─────────────────────────────────────────────────────────────
function LockBar({ event, hasFixtures, scored, patchEvent }) {
  const locked = event.fixtures_locked
  async function toggle() {
    if (locked && !window.confirm(`Unlock fixtures? They can then be regenerated or deleted${scored ? ` — and the ${scored} scores with them` : ''}. Scores stay unless you change the draw.`)) return
    await patchEvent({ fixtures_locked: !locked })
  }
  return (
      <div className={`flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between ${locked ? 'on-block bg-block text-on-block shadow-[var(--block-edge)]' : 'bg-surface-alt text-primary'}`}>
        <div className="min-w-0 flex-1">
          <p className="text-base font-extrabold">{locked ? '🔒 Locked — only scores can change' : 'Unlocked'}</p>
          <p className={`mt-1 text-sm ${locked ? 'text-on-block-muted' : 'text-muted'}`}>
            {locked
              ? 'Nobody can add, delete or rearrange fixtures or players until you unlock. The database enforces it.'
              : 'Lock before entering scores, so a slip can’t delete or reshuffle the draw.'}
          </p>
        </div>
        <button disabled={!hasFixtures && !locked} onClick={toggle}
          className={locked ? 'btn-lime shrink-0' : 'btn-primary shrink-0'}>
          {locked ? 'Unlock' : 'Lock fixtures'}
        </button>
      </div>
  )
}

// ── 4. Scores ───────────────────────────────────────────────────────────
// Scoring is organised by court, not round: each scorer picks their court
// (remembered on the phone) and works down that court's queue.
function Scores({ n, fixtures, names, locked }) {
  const eventId = fixtures[0]?.event_id
  const courts = [...new Set(fixtures.map(f => f.court))].sort((a, b) => a - b)
  const key = `ladder-court-${eventId}`
  const [court, setCourtState] = useState(() => {
    try { const v = Number(localStorage.getItem(key)); return v > 0 ? v : 0 } catch { return 0 }
  })
  const setCourt = (c) => { setCourtState(c); try { localStorage.setItem(key, String(c)) } catch { /* private mode */ } }
  const [openId, setOpenId] = useState(null)
  const closeSheet = useCallback(() => setOpenId(null), [])
  const open = locked ? fixtures.find(f => f.id === openId) : null

  if (!fixtures.length) return <Step n={n} title="Scores"><p className="text-[15px] text-muted">Generate and lock the fixtures first.</p></Step>
  if (!locked) return <Step n={n} title="Scores"><p className="text-[15px] text-muted">Lock the fixtures to start entering scores.</p></Step>

  const allDone = fixtures.every(f => f.status === 'completed')
  const active = courts.includes(court) ? [court] : courts
  const order = (x, y) => x.round - y.round || x.court - y.court
  const pending = fixtures.filter(f => f.status !== 'completed').sort(order)
  const nowGames = active.map(c => pending.find(f => f.court === c)).filter(Boolean)
  const nowIds = new Set(nowGames.map(f => f.id))
  const upNext = pending.filter(f => active.includes(f.court) && !nowIds.has(f.id))
  const done = fixtures.filter(f => f.status === 'completed' && active.includes(f.court)).sort((x, y) => order(y, x))

  // Courts drift apart: a player in this court's next game may still be
  // playing an earlier round on another court.
  const waitingOn = (f) => {
    const ids = new Set([f.a1, f.a2, f.b1, f.b2])
    const busy = pending.filter(g => g.id !== f.id && g.round < f.round && [g.a1, g.a2, g.b1, g.b2].some(id => ids.has(id)))
    if (!busy.length) return null
    const who = [...new Set(busy.flatMap(g => [g.a1, g.a2, g.b1, g.b2].filter(id => ids.has(id))))].map(id => names.get(id) || 'Player')
    return `Waiting for ${who.join(', ')} to finish on Court ${[...new Set(busy.map(g => g.court))].join(' & ')}`
  }
  const isOn = (c) => court === c || (c === 0 && !courts.includes(court))
  const pill = (c, label, finished) => (
    <button key={c} type="button" aria-pressed={isOn(c)} aria-label={finished ? `${label}, all scored` : label} onClick={() => setCourt(c)}
      className={`min-h-[48px] flex-1 whitespace-nowrap rounded-full border-[1.5px] px-3 text-[15px] font-extrabold transition ${isOn(c) ? 'border-transparent bg-interactive text-inverse' : 'border-border text-primary'}`}>
      {finished && <span aria-hidden="true">✓ </span>}{label}
    </button>
  )
  const left = (c) => pending.filter(f => f.court === c).length

  return (
    <Step n={n} title="Scores" done={allDone}>
      <p className="mb-2 text-sm font-semibold text-muted" id="court-pick">Which court are you scoring?</p>
      <div className="flex gap-2" role="group" aria-labelledby="court-pick">
        {courts.length > 1 && pill(0, 'All')}
        {courts.map(c => pill(c, `Court ${c}`, left(c) === 0))}
      </div>

      {nowGames.length > 0 && (
        <section className="mt-5" aria-label="On court now">
          <h3 className="mb-2 flex items-baseline justify-between gap-3">
            <span className="eyebrow text-secondary">On court now</span>
            <span className="text-sm font-semibold text-muted tabular-nums">{pending.filter(f => active.includes(f.court)).length} left{active.length === 1 ? ` on Court ${active[0]}` : ''}</span>
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {nowGames.map(f => <GameTile key={f.id} fixture={f} names={names} onOpen={setOpenId} note={waitingOn(f)} />)}
          </div>
        </section>
      )}
      {!nowGames.length && !allDone && (
        <p className="hand mt-5 text-center text-[1.6rem] text-coffee">this court is done. nice work!</p>
      )}

      {upNext.length > 0 && (
        <details className="group mt-5">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between rounded-2xl px-1 text-[15px] font-extrabold text-primary">
            Up next <span className="text-sm font-semibold text-muted">{upNext.length} game{upNext.length === 1 ? '' : 's'} <span className="inline-block transition group-open:rotate-180">▾</span></span>
          </summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {upNext.map(f => <GameTile key={f.id} fixture={f} names={names} onOpen={setOpenId} quiet />)}
          </div>
        </details>
      )}

      {done.length > 0 && (
        <details className="group mt-3">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between rounded-2xl px-1 text-[15px] font-extrabold text-primary">
            Done <span className="text-sm font-semibold text-muted">{done.length} · tap to fix a score <span className="inline-block transition group-open:rotate-180">▾</span></span>
          </summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {done.map(f => <GameTile key={f.id} fixture={f} names={names} onOpen={setOpenId} />)}
          </div>
        </details>
      )}

      {open && <ScoreSheet key={`${open.id}-${open.updated_at}`} fixture={open} names={names} onClose={closeSheet} />}
      {allDone && <p className="hand mt-4 text-center text-[1.8rem] text-coffee">every score is in. set the ladder to Final!</p>}
    </Step>
  )
}

// One tappable tile per game; scoring happens in a bottom sheet so the
// person on court gets big targets and the keyboard never covers the list.
function GameTile({ fixture: f, names, onOpen, note, quiet }) {
  const done = f.status === 'completed'
  const n = (id) => names.get(id) || 'Player'
  const line = (p1, p2, score, won) => (
    <div className="flex items-center justify-between gap-3">
      <span className={`min-w-0 text-[15px] leading-snug text-primary ${won ? 'font-extrabold' : 'font-semibold'}`}>{n(p1)} <span className="font-normal text-muted">&amp;</span> {n(p2)}</span>
      {done && <span className={`shrink-0 text-[1.75rem] font-black leading-none tabular-nums ${won ? 'text-primary' : 'text-muted'}`}>{score}</span>}
    </div>
  )
  return (
    <button type="button" onClick={() => onOpen(f.id)}
      aria-label={`Round ${f.round}, court ${f.court}: ${n(f.a1)} and ${n(f.a2)} versus ${n(f.b1)} and ${n(f.b2)}. ${done ? `Final ${f.score_a} to ${f.score_b}. Tap to edit.` : 'Tap to enter the score.'}`}
      className={`block w-full rounded-[24px] border-[1.5px] px-5 py-4 text-left transition active:scale-[0.99] ${done || quiet ? 'border-border bg-bg' : 'border-border-strong bg-surface hover:border-primary'}`}>
      <div className="mb-2 flex items-center justify-between">
        <span className="eyebrow text-secondary">Round {f.round} · Court {f.court}</span>
        {done
          ? <span className="text-xs font-bold text-secondary underline underline-offset-4">Edit</span>
          : !quiet && <span className="rounded-full bg-lime px-3 py-1 text-xs font-extrabold text-on-lime">Tap to score</span>}
      </div>
      {line(f.a1, f.a2, f.score_a, done && f.score_a > f.score_b)}
      <div className="my-2 h-px bg-border" aria-hidden="true" />
      {line(f.b1, f.b2, f.score_b, done && f.score_b > f.score_a)}
      {note && <p className="mt-3 rounded-xl bg-surface-alt px-3 py-2 text-sm font-semibold text-secondary">⏳ {note}</p>}
    </button>
  )
}

function ScoreSheet({ fixture: f, names, onClose }) {
  const done = f.status === 'completed'
  const [a, setA] = useState(done ? f.score_a : 0)
  const [b, setB] = useState(done ? f.score_b : 0)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const n = (id) => names.get(id) || 'Player'
  const problem = scoreError(a, b)

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  async function write(patch) {
    setBusy(true)
    const { error } = await supabase.from('ladder_fixtures').update(patch).eq('id', f.id)
    setBusy(false)
    if (error) setErr(error.message); else onClose()
  }
  const save = () => { if (!problem) write({ score_a: a, score_b: b, status: 'completed' }) }
  const clear = () => { if (window.confirm('Clear this score? The game goes back to not played.')) write({ score_a: null, score_b: null, status: 'scheduled' }) }

  // "Won": 11, or two clear of the other side once it's past 9 (win by 2).
  const winTo = (other) => Math.max(11, other + 2)
  const clamp = (v) => Math.max(0, Math.min(99, v))

  const side = (label, p1, p2, value, set, other, id) => {
    const leading = value > other
    return (
      <div className={`rounded-[22px] border-[1.5px] p-4 ${leading ? 'border-transparent bg-block on-block text-on-block' : 'border-border bg-bg'}`}>
        <div className="flex items-start justify-between gap-3">
          <p id={`${id}-l`} className={`min-h-[40px] min-w-0 text-base font-extrabold leading-snug ${leading ? '' : 'text-primary'}`}>
            <span className="sr-only">{label}: </span>{n(p1)} <span className="font-normal opacity-70">&amp;</span> {n(p2)}
          </p>
          {Math.max(value, other) < 11 && <button type="button" onClick={() => set(winTo(other))}
            className={`min-h-[40px] shrink-0 rounded-full px-3 text-sm font-extrabold ${leading ? 'bg-lime text-on-lime' : 'border-[1.5px] border-border-strong text-primary'}`}>
            Won {winTo(other)}
          </button>}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <button type="button" aria-label={`${label} minus one`} disabled={value <= 0} onClick={() => set(clamp(value - 1))}
            className={`grid h-16 w-16 shrink-0 place-items-center rounded-full text-3xl font-black disabled:opacity-30 ${leading ? 'bg-white/15' : 'border-[1.5px] border-border-strong text-primary'}`}>−</button>
          <input aria-labelledby={`${id}-l`} inputMode="numeric" pattern="[0-9]*" autoComplete="off"
            value={value} onFocus={e => e.target.select()}
            onChange={e => set(clamp(Number(e.target.value.replace(/\D/g, '').slice(0, 2)) || 0))}
            className={`h-16 w-full min-w-0 bg-transparent text-center text-[3.5rem] font-black leading-none tabular-nums outline-none ${leading ? '' : 'text-primary'}`} />
          <button type="button" aria-label={`${label} plus one`} disabled={value >= 99} onClick={() => set(clamp(value + 1))}
            className={`grid h-16 w-16 shrink-0 place-items-center rounded-full text-3xl font-black ${leading ? 'bg-lime text-on-lime' : 'bg-interactive text-inverse'}`}>+</button>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-5" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="score-title"
        className="animate-sheet-up max-h-[94vh] w-full overflow-y-auto rounded-t-[28px] bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:max-w-md sm:rounded-[28px]"
        onClick={e => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="eyebrow text-secondary">Round {f.round} · Court {f.court}</p>
            <h2 id="score-title" className="heading-md text-primary">{done ? 'Edit score' : 'Enter score'}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-11 w-11 place-items-center rounded-full border-[1.5px] border-border text-xl text-muted">×</button>
        </div>
        {side('Team 1', f.a1, f.a2, a, setA, b, `${f.id}-a`)}
        <p className="my-2 text-center text-xs font-extrabold uppercase tracking-[0.2em] text-muted" aria-hidden="true">vs</p>
        {side('Team 2', f.b1, f.b2, b, setB, a, `${f.id}-b`)}
        <p role={err ? 'alert' : undefined} className={`mt-3 min-h-[1.25rem] text-center text-sm font-semibold ${err ? 'text-error' : 'text-muted'}`}>
          {err || (a === 0 && b === 0 ? 'Tap Won on the winners, then set the other score.' : problem || '')}
        </p>
        <button type="button" className="btn-primary mt-2 min-h-[56px] w-full text-lg" disabled={busy || !!problem} onClick={save}>
          {busy ? 'Saving…' : problem ? 'Save score' : `Save ${a}–${b}`}
        </button>
        <div className="mt-3 flex items-center justify-center gap-6">
          <button type="button" className="min-h-[44px] text-sm font-bold text-muted underline underline-offset-4" onClick={onClose}>Cancel</button>
          {done && <button type="button" className="min-h-[44px] text-sm font-bold text-error underline underline-offset-4" disabled={busy} onClick={clear}>Clear score</button>}
        </div>
      </div>
    </div>
  )
}

// ── Export and delete ───────────────────────────────────────────────────
function Extras({ event, players, fixtures, locked, setMsg, onDeleted }) {
  const done = fixtures.filter(f => f.status === 'completed')

  async function download() {
    let dupr = new Map()
    if (event.session_id) {
      const { data } = await supabase.from('players').select('id, dupr_id, partner_dupr_id').eq('session_id', event.session_id)
      for (const p of data || []) dupr.set(p.id, p)
    }
    const byId = new Map(players.map(p => [p.id, p]))
    const id = (pid) => {
      const p = byId.get(pid); const src = p && dupr.get(p.source_player_id)
      return (src && (p.is_partner ? src.partner_dupr_id : src.dupr_id)) || ''
    }
    const nm = (pid) => byId.get(pid)?.name || ''
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const head = ['Date', 'Round', 'Court', 'Team A player 1', 'DUPR ID', 'Team A player 2', 'DUPR ID', 'Team B player 1', 'DUPR ID', 'Team B player 2', 'DUPR ID', 'Team A score', 'Team B score']
    const lines = done.map(f => [event.event_date, f.round, f.court, nm(f.a1), id(f.a1), nm(f.a2), id(f.a2), nm(f.b1), id(f.b1), nm(f.b2), id(f.b2), f.score_a, f.score_b])
    const csv = [head, ...lines].map(r => r.map(q).join(',')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `${event.name.replace(/[^\w-]+/g, '_')}_${event.event_date || 'results'}.csv`
    a.click()
  }

  async function remove() {
    if (!window.confirm(`Delete “${event.name}” with its roster, fixtures and scores? This can’t be undone.`)) return
    const { error } = await supabase.from('ladder_events').delete().eq('id', event.id)
    if (error) setMsg({ kind: 'error', text: error.message }); else onDeleted()
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-6">
      <button className="btn-ghost min-h-[48px] px-5 text-sm font-bold uppercase tracking-[0.08em]" disabled={!done.length} onClick={download}>
        Results CSV for DUPR
      </button>
      <button className="text-sm font-bold text-error underline underline-offset-4 disabled:opacity-40" disabled={locked} title={locked ? 'Unlock the fixtures first' : ''} onClick={remove}>
        Delete ladder
      </button>
    </div>
  )
}

// ── Podium photo (Wall of Fame) ─────────────────────────────────────────
// One photo per finished ladder. Shown on /fame and drawn into the
// Instagram story players share. Shrunk on the phone before upload, which
// also drops EXIF (location). The framing slider picks which part stays in
// view when the photo is cropped, same as the story does.
function PodiumPhoto({ event, patchEvent, setMsg }) {
  const fileRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [focus, setFocus] = useState(event.podium_photo_focus ?? 0.35)
  const url = famePhotoUrl(event.podium_photo_path)
  const dirty = Math.abs(focus - (event.podium_photo_focus ?? 0.35)) > 0.001

  useEffect(() => { setFocus(event.podium_photo_focus ?? 0.35) }, [event.podium_photo_path, event.podium_photo_focus])

  async function upload(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) { setMsg({ kind: 'error', text: 'That isn’t a photo. Pick a JPEG or PNG.' }); return }
    setBusy(true)
    try {
      const blob = await shrinkPhoto(file)
      const path = `${event.id}/${Date.now()}.jpg`
      const { error } = await supabase.storage.from(FAME_BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
      if (error) throw error
      const old = event.podium_photo_path
      if (await patchEvent({ podium_photo_path: path, podium_photo_focus: 0.35 })) {
        if (old) await supabase.storage.from(FAME_BUCKET).remove([old])
        setMsg({ kind: 'ok', text: 'Photo added to the wall of fame.' })
      } else {
        await supabase.storage.from(FAME_BUCKET).remove([path])
      }
    } catch (err) {
      setMsg({ kind: 'error', text: err.message || 'Couldn’t upload that photo.' })
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    const old = event.podium_photo_path
    setBusy(true)
    if (await patchEvent({ podium_photo_path: null, podium_photo_focus: 0.35 }) && old) {
      await supabase.storage.from(FAME_BUCKET).remove([old])
    }
    setBusy(false)
  }

  return (
    <Step title="Podium photo" right={url ? <span className="text-xs font-bold text-secondary">On the wall</span> : null}>
      <p className="-mt-2 mb-4 text-sm text-muted">Shows on the wall of fame and in the Instagram story players share.</p>
      <input ref={fileRef} type="file" accept="image/*" className="sr-only" onChange={upload} tabIndex={-1} aria-hidden="true" />
      {url ? (
        <>
          <img src={url} alt="Podium photo" className="aspect-[6/5] w-full rounded-[20px] border-[1.5px] border-border object-cover"
            style={{ objectPosition: `50% ${focus * 100}%` }} />
          <label className="mt-3 block">
            <span className={label}>Framing: drag to keep faces in view</span>
            <input type="range" min="0" max="1" step="0.05" value={focus} onChange={e => setFocus(Number(e.target.value))}
              className="w-full accent-interactive" />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            {dirty && <button type="button" className="btn-primary min-h-[44px] px-5 text-xs" disabled={busy} onClick={() => patchEvent({ podium_photo_focus: focus })}>Save framing</button>}
            <button type="button" className="btn-ghost min-h-[44px] px-5 text-xs" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? 'Working…' : 'Replace photo'}</button>
            <button type="button" className="btn-ghost min-h-[44px] px-5 text-xs" disabled={busy} onClick={remove}>Remove</button>
          </div>
        </>
      ) : (
        <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}
          className="flex min-h-[96px] w-full items-center justify-center rounded-[20px] border-[1.5px] border-dashed border-border bg-surface-alt text-sm font-bold text-primary">
          {busy ? 'Uploading…' : '+ Add the podium photo'}
        </button>
      )}
    </Step>
  )
}
