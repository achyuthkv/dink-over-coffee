import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabase.js'
import {
  FORMATS, planEvent, generateDraw, kotcNextRound, standings, scoreError,
  americanoTarget, GAME_MINUTES
} from '../lib/formats.js'
import { parseRoster, freshRows, rowsFromSignups, teamsFromRoster, sitOutsByRound } from '../lib/roster.js'
import { buildDuprCsv, missingDuprIds } from '../lib/duprCsv.js'
import { eventUrl, signupUrl, scoreUrl } from '../lib/communities.js'
import { useLadder, namesOf, GameCard, StandingsTable } from '../components/ladder/parts.jsx'
import { HostShell, Field, Notice, CopyButton, Toggle, Section } from './ui.jsx'

const FORMAT_ORDER = ['rotating', 'americano', 'kotc', 'doubles', 'singles']

export default function HostEvent({ eventId, community, onBack, onSignOut }) {
  const [event, setEvent] = useState(null)
  const [links, setLinks] = useState(null)
  const [msg, setMsg] = useState(null)
  const { players, fixtures, loading, reload } = useLadder(eventId)

  const loadEvent = useCallback(async () => {
    const [{ data: e }, { data: l }] = await Promise.all([
      supabase.from('ladder_events').select('*').eq('id', eventId).single(),
      supabase.from('ladder_event_links').select('*').eq('event_id', eventId).maybeSingle()
    ])
    setEvent(e); setLinks(l)
  }, [eventId])
  useEffect(() => { loadEvent() }, [loadEvent])

  async function patch(p) {
    const { data, error } = await supabase.from('ladder_events').update(p).eq('id', eventId).select('*').single()
    if (error) { setMsg({ kind: 'error', text: error.message }); return false }
    setEvent(data); setMsg(null); return true
  }
  const fail = (e) => setMsg({ kind: 'error', text: e?.message || String(e) })
  const ok = (text) => setMsg({ kind: 'ok', text })

  if (!event || loading) return <HostShell onBack={onBack} onSignOut={onSignOut}><p className="text-center text-sm text-muted">Loading…</p></HostShell>

  const fmt = FORMATS[event.format]
  const isPublic = community.status === 'approved' && event.status !== 'draft'
  const common = { event, community, players, fixtures, patch, reload, fail, ok }

  return (
    <HostShell onBack={onBack} onSignOut={onSignOut} wide>
      <h1 className="heading-lg text-primary">{event.name}</h1>
      <p className="mt-1 text-sm text-muted">{[fmt.label, event.is_dupr ? 'DUPR event' : 'Not for DUPR', `${players.length} players`].join(' · ')}</p>
      {isPublic && (
        <div className="mt-3 flex flex-wrap gap-2">
          <a className="btn-ghost min-h-[44px] px-4 text-sm font-bold" href={`/c/${community.slug}/${event.id}`} target="_blank" rel="noreferrer">Open public page</a>
          <CopyButton text={eventUrl(community.slug, event.id)} label="Copy page link" />
        </div>
      )}
      {msg && <Notice kind={msg.kind} className="mt-4">{msg.text}</Notice>}

      <div className="mt-6 space-y-5">
        <Details {...common} />
        <Planner {...common} />
        <Players {...common} links={links} />
        <Draw {...common} />
        <Play {...common} links={links} />
        <Finish {...common} onDeleted={onBack} />
      </div>
    </HostShell>
  )
}

// ── 1. Event details and format ────────────────────────────────────────
function Details({ event, fixtures, patch }) {
  const [form, setForm] = useState({ name: event.name, event_date: event.event_date || '', venue: event.venue || '' })
  const drawn = fixtures.length > 0
  const dirty = form.name !== event.name || form.event_date !== (event.event_date || '') || form.venue !== (event.venue || '')

  function chooseFormat(f) {
    const p = { format: f }
    if (f === 'americano' && !event.points_total) p.points_total = americanoTarget(event.game_minutes || 15, { dupr: event.is_dupr })
    patch(p)
  }
  function setDupr(on) {
    const p = { is_dupr: on }
    // DUPR does not take ties: keep an Americano total odd.
    if (on && event.format === 'americano' && event.points_total && event.points_total % 2 === 0) p.points_total = event.points_total + 1
    patch(p)
  }

  return (
    <Section step={1} title="Event">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><input className="input" maxLength={80} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></Field>
        <Field label="Date"><input type="date" className="input" value={form.event_date} onChange={e => setForm(f => ({ ...f, event_date: e.target.value }))} /></Field>
        <div className="sm:col-span-2"><Field label="Venue"><input className="input" maxLength={160} value={form.venue} onChange={e => setForm(f => ({ ...f, venue: e.target.value }))} /></Field></div>
      </div>
      {dirty && <button className="btn-primary mt-4 w-full" onClick={() => patch({ name: form.name.trim() || 'Ladder', event_date: form.event_date || null, venue: form.venue.trim() || null })}>Save details</button>}

      <fieldset className="mt-6" disabled={drawn}>
        <legend className="mb-2 ml-4 text-xs font-bold uppercase tracking-[0.08em] text-muted">Format</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {FORMAT_ORDER.map(f => (
            <button key={f} type="button" aria-pressed={event.format === f} onClick={() => chooseFormat(f)}
              className={`rounded-3xl border-[1.5px] px-4 py-3 text-left transition disabled:opacity-60 ${event.format === f ? 'border-transparent bg-interactive text-inverse' : 'border-border text-primary hover:border-border-strong'}`}>
              <span className="block text-[15px] font-extrabold">{FORMATS[f].label}</span>
              <span className={`mt-0.5 block text-sm ${event.format === f ? 'opacity-85' : 'text-muted'}`}>{FORMATS[f].blurb}</span>
            </button>
          ))}
        </div>
        {drawn && <p className="ml-4 mt-2 text-xs text-muted">Clear the draw to change the format.</p>}
      </fieldset>

      <div className="mt-6 space-y-4">
        <Toggle checked={event.is_dupr} onChange={setDupr} label="DUPR event"
          hint={event.is_dupr ? 'Players give their DUPR ID at sign-up, and you can download the DUPR upload file.' : 'Played for fun: no DUPR IDs needed.'} />
        {event.format === 'americano' && (
          <Field label="Points per game" hint={event.is_dupr ? 'Odd, so every game has a winner (DUPR takes no ties).' : 'The two scores add up to this. Ties count.'}>
            <input type="number" inputMode="numeric" min={4} max={99} className="input" value={event.points_total ?? ''}
              onChange={e => patch({ points_total: e.target.value ? Math.max(4, Math.min(99, +e.target.value)) : null })} />
          </Field>
        )}
      </div>
    </Section>
  )
}

// ── 2. Courts and time ─────────────────────────────────────────────────
function Planner({ event, players, fixtures, patch }) {
  const fmt = FORMATS[event.format]
  const roster = fmt.fixedTeams ? Math.floor(players.length / 2) : players.length
  const [expected, setExpected] = useState('')
  const [maxCourts, setMaxCourts] = useState(Math.max(event.courts, 4))
  const units = roster >= (fmt.perSide === 1 || fmt.fixedTeams ? 2 : 4) ? roster : (+expected || (fmt.fixedTeams ? 8 : 16))
  const minutes = event.time_window_minutes || 120
  const gameMin = event.format === 'americano' && event.points_total ? Math.round(event.points_total * 0.6) : (event.game_minutes || GAME_MINUTES[11])
  const plan = useMemo(() => planEvent({ format: event.format, units, courts: maxCourts, minutes, gameMinutes: gameMin }), [event.format, units, maxCourts, minutes, gameMin])
  const unitWord = fmt.fixedTeams ? 'teams' : 'players'

  return (
    <Section step={2} title="Courts and time">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Courts available"><input type="number" min={1} max={12} className="input" value={maxCourts} onChange={e => setMaxCourts(Math.max(1, Math.min(12, +e.target.value || 1)))} /></Field>
        <Field label="Time (minutes)"><input type="number" min={15} max={720} step={15} className="input" value={minutes} onChange={e => patch({ time_window_minutes: Math.max(15, Math.min(720, +e.target.value || 15)) })} /></Field>
        {event.format === 'americano'
          ? <Field label="Minutes per game" hint="From the points total"><input className="input" value={gameMin} readOnly /></Field>
          : <Field label="Minutes per game" hint="To 11: about 15"><input type="number" min={3} max={90} className="input" value={event.game_minutes || 15} onChange={e => patch({ game_minutes: Math.max(3, Math.min(90, +e.target.value || 15)) })} /></Field>}
      </div>
      {roster < (fmt.perSide === 1 || fmt.fixedTeams ? 2 : 4) && (
        <div className="mt-4"><Field label={`${unitWord} expected`} hint="Until the roster is in"><input type="number" min={2} max={200} className="input" value={expected} placeholder={String(units)} onChange={e => setExpected(e.target.value)} /></Field></div>
      )}

      {plan.options.length === 0 ? (
        <p className="mt-4 text-sm text-muted">Not enough {unitWord} for one game yet.</p>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[30rem] text-left text-sm tabular-nums">
            <caption className="sr-only">What fits for each number of courts</caption>
            <thead><tr className="border-b-[1.5px] border-border text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
              <th className="py-2 pr-2">Courts</th><th className="px-2 py-2">Rounds</th><th className="px-2 py-2">Games each</th><th className="px-2 py-2">Sitting out</th><th className="px-2 py-2">Full rotation</th><th />
            </tr></thead>
            <tbody>
              {plan.options.map(o => {
                const rec = o.courts === plan.recommended.courts
                return (
                  <tr key={o.courts} className={`border-b border-border last:border-0 ${rec ? 'font-bold text-primary' : 'text-muted'}`}>
                    <td className="py-2.5 pr-2">{o.courts}{rec && <span className="ml-2 rounded-full bg-lime px-2 py-0.5 text-[10px] font-extrabold uppercase text-on-lime">Best</span>}</td>
                    <td className="px-2 py-2.5">{event.format === 'kotc' ? o.rounds : o.rounds}</td>
                    <td className="px-2 py-2.5">{o.gamesEach}</td>
                    <td className="px-2 py-2.5">{o.sittingOut} a round</td>
                    <td className="px-2 py-2.5">{event.format === 'kotc' ? '—' : o.completesRotation ? 'Yes' : `${o.fullRotationRounds} rounds (${Math.round(o.fullRotationMinutes)} min)`}</td>
                    <td className="py-1.5 pl-2 text-right">
                      {event.courts === o.courts
                        ? <span className="text-xs font-bold text-secondary">Using</span>
                        : <button disabled={fixtures.length > 0} className="min-h-[40px] rounded-full border-[1.5px] border-border px-3 text-xs font-bold text-primary disabled:opacity-40" onClick={() => patch({ courts: o.courts })}>Use</button>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-muted">
            {units} {unitWord}, {minutes} minutes, about {plan.slotMinutes} minutes a round including changeover.
            {fixtures.length > 0 && ' Clear the draw to change courts.'}
          </p>
        </div>
      )}
    </Section>
  )
}

// ── 3. Players ─────────────────────────────────────────────────────────
function Players({ event, players, fixtures, links, patch, reload, fail, ok }) {
  const fmt = FORMATS[event.format]
  const [signups, setSignups] = useState([])
  const [paste, setPaste] = useState('')
  const drawn = fixtures.length > 0

  const loadSignups = useCallback(async () => {
    const { data } = await supabase.from('ladder_signups').select('*').eq('event_id', event.id).order('created_at')
    setSignups(data || [])
  }, [event.id])
  useEffect(() => { loadSignups() }, [loadSignups])

  const waiting = signups.filter(s => !s.ladder_player_id)

  async function addRows(rows) {
    const fresh = freshRows(rows, players)
    if (!fresh.length) { ok('Everyone is already on the roster.'); return }
    const start = players.reduce((m, p) => Math.max(m, p.sort_order), 0) + 1
    const { data, error } = await supabase.from('ladder_players')
      .insert(fresh.map((r, i) => ({ event_id: event.id, name: r.name, dupr_id: r.dupr_id || null, sort_order: start + i })))
      .select('id, name')
    if (error) return fail(error)
    const byName = new Map(data.map(p => [p.name.toLowerCase(), p.id]))
    await Promise.all(fresh.filter(r => r.signup_id).map(r =>
      supabase.from('ladder_signups').update({ ladder_player_id: byName.get(r.name.toLowerCase()) }).eq('id', r.signup_id)))
    ok(`Added ${fresh.length} to the roster.`)
    reload(); loadSignups()
  }

  async function remove(p) {
    const { error } = await supabase.from('ladder_players').delete().eq('id', p.id)
    if (error) fail(error.message.includes('foreign key') ? `${p.name} is in the draw. Clear the draw first.` : error); else reload()
  }
  async function setDuprId(p, v) {
    const id = v.replace(/\s/g, '').toUpperCase() || null
    if (id && !/^[A-Z0-9]{4,10}$/.test(id)) return fail('A DUPR ID is 4 to 10 letters and numbers.')
    const { error } = await supabase.from('ladder_players').update({ dupr_id: id }).eq('id', p.id)
    if (error) fail(error); else reload()
  }
  async function move(i, dir) {
    const j = i + dir
    if (j < 0 || j >= players.length) return
    const a = players[i], b = players[j]
    await supabase.from('ladder_players').update({ sort_order: b.sort_order }).eq('id', a.id)
    await supabase.from('ladder_players').update({ sort_order: a.sort_order === b.sort_order ? b.sort_order + dir : a.sort_order }).eq('id', b.id)
    reload()
  }

  const share = links && `${signupUrl(event.id, links.signup_token)}`
  const shareText = share && `Sign up for ${event.name}: ${share}`

  return (
    <Section step={3} title="Players" right={<span className="text-sm font-bold text-muted">{players.length}</span>}>
      <Toggle checked={event.signup_open} onChange={on => patch({ signup_open: on })} label="Sign-up link"
        hint={`Players add their name and phone${event.is_dupr ? ' and DUPR ID' : ''}${fmt.fixedTeams ? ', and their partner' : ''}. Only you see the phone numbers.`} />
      {event.signup_open && share && (
        <div className="mt-3 flex flex-wrap gap-2">
          <CopyButton text={share} label="Copy sign-up link" />
          <a className="btn-ghost min-h-[44px] px-4 text-sm font-bold" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer">Share on WhatsApp</a>
        </div>
      )}

      {signups.length > 0 && (
        <div className="mt-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold uppercase tracking-[0.08em] text-primary">Signed up ({signups.length})</h3>
            {waiting.length > 0 && !drawn && <button className="btn-primary min-h-[40px] px-4 text-sm" onClick={() => addRows(rowsFromSignups(waiting))}>Add {waiting.length} to roster</button>}
          </div>
          <ul className="mt-2 divide-y divide-border rounded-3xl border-[1.5px] border-border">
            {signups.map(s => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                <span className="font-bold text-primary">{s.name}{s.partner_name && <span className="font-normal text-muted"> &amp; {s.partner_name}</span>}</span>
                <span className="text-muted tabular-nums">
                  {s.phone && <a className="underline underline-offset-2" href={`tel:${s.phone}`}>{s.phone}</a>}
                  {s.dupr_id && ` · ${s.dupr_id}`}
                  {s.ladder_player_id && ' · on roster'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!drawn && (
        <div className="mt-5">
          <Field label="Add players" hint={fmt.fixedTeams ? 'One team per line: "Jane & Alex". Add a DUPR ID in brackets: "Jane (AB12C3) & Alex".' : 'One per line. Add a DUPR ID after a comma: "Jane Doe, AB12C3". A numbered WhatsApp list works too.'}>
            <textarea rows={4} className="input" value={paste} onChange={e => setPaste(e.target.value)} placeholder={fmt.fixedTeams ? 'Jane & Alex\nSam & Chris' : 'Jane Doe\nAlex Smith, DE45F6'} />
          </Field>
          <button className="btn-ghost mt-2 min-h-[44px] w-full text-sm font-bold" disabled={!paste.trim()} onClick={async () => { await addRows(parseRoster(paste)); setPaste('') }}>Add to roster</button>
        </div>
      )}

      {players.length > 0 && (
        <ol className="mt-5 space-y-1.5">
          {players.map((p, i) => (
            <li key={p.id} className={`flex items-center gap-2 rounded-2xl px-3 py-1.5 ${fmt.fixedTeams && i % 2 === 0 ? 'mt-3 first:mt-0' : ''} ${fmt.fixedTeams ? 'bg-surface-alt' : ''}`}>
              <span className="w-7 shrink-0 text-right text-xs font-bold text-muted tabular-nums">{fmt.fixedTeams ? (i % 2 === 0 ? `T${i / 2 + 1}` : '') : i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-primary">{p.name}</span>
              {event.is_dupr && (
                <input aria-label={`DUPR ID for ${p.name}`} defaultValue={p.dupr_id || ''} placeholder="DUPR ID" maxLength={10}
                  className={`w-28 rounded-full border-[1.5px] bg-transparent px-3 py-1.5 text-sm uppercase ${p.dupr_id ? 'border-border' : 'border-error/60'}`}
                  onBlur={e => { if ((e.target.value.trim().toUpperCase() || null) !== (p.dupr_id || null)) setDuprId(p, e.target.value) }} />
              )}
              {!drawn && fmt.fixedTeams && <>
                <button aria-label={`Move ${p.name} up`} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface" onClick={() => move(i, -1)}>↑</button>
                <button aria-label={`Move ${p.name} down`} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface" onClick={() => move(i, 1)}>↓</button>
              </>}
              {!drawn && <button aria-label={`Remove ${p.name}`} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-error" onClick={() => remove(p)}>×</button>}
            </li>
          ))}
        </ol>
      )}
      {fmt.fixedTeams && players.length % 2 === 1 && <p className="mt-3 text-sm text-error">Odd number of players: every team needs two.</p>}
    </Section>
  )
}

// ── 4. The draw ────────────────────────────────────────────────────────
function Draw({ event, players, fixtures, reload, fail, ok }) {
  const fmt = FORMATS[event.format]
  const units = fmt.fixedTeams ? Math.floor(players.length / 2) : players.length
  const gameMin = event.format === 'americano' && event.points_total ? Math.round(event.points_total * 0.6) : (event.game_minutes || GAME_MINUTES[11])
  const plan = useMemo(() => planEvent({ format: event.format, units, courts: event.courts, minutes: event.time_window_minutes || 120, gameMinutes: gameMin }), [event, units, gameMin])
  const option = plan.options.find(o => o.courts === Math.min(event.courts, plan.options.length)) || plan.options.at(-1)
  const [rounds, setRounds] = useState(null)
  const [seed, setSeed] = useState(1)
  const [busy, setBusy] = useState(false)
  const r = rounds ?? option?.rounds ?? 0
  const scored = fixtures.filter(f => f.status === 'completed').length
  const names = useMemo(() => namesOf(players), [players])

  const preview = useMemo(() => {
    if (fixtures.length || !option || event.format === 'kotc') return null
    try {
      return generateDraw(event.format, { players: players.map(p => p.id), teams: teamsFromRoster(players), courts: event.courts, rounds: r, seed })
    } catch (e) { return { error: e.message } }
  }, [fixtures.length, option, event.format, event.courts, players, r, seed])

  async function save(list) {
    setBusy(true)
    const { error } = await supabase.from('ladder_fixtures').insert(list.map(f => ({ ...f, event_id: event.id })))
    setBusy(false)
    if (error) fail(error); else { ok('Draw saved.'); reload() }
  }
  async function clear() {
    if (scored && !window.confirm(`Clear the draw and its ${scored} scores?`)) return
    const { error } = await supabase.from('ladder_fixtures').delete().eq('event_id', event.id)
    if (error) fail(error); else reload()
  }
  async function kotcStart() {
    try { await save(generateDraw('kotc', { players: players.map(p => p.id), courts: event.courts, seed: Date.now() % 100000 })) } catch (e) { fail(e) }
  }
  async function kotcNext() {
    try { await save(kotcNextRound(players.map(p => p.id), fixtures)) } catch (e) { fail(e) }
  }

  const lastRound = fixtures.length ? Math.max(...fixtures.map(f => f.round)) : 0
  const lastDone = lastRound && fixtures.filter(f => f.round === lastRound).every(f => f.status === 'completed')

  return (
    <Section step={4} title="Fixtures">
      {event.format === 'kotc' ? (
        fixtures.length === 0 ? (
          <>
            <p className="text-[15px] text-muted">Round 1 is a random draw on {Math.min(event.courts, Math.floor(players.length / 4))} courts, court 1 at the top. After each round, winners move up and losers move down, with new partners.</p>
            <button className="btn-primary mt-4 w-full" disabled={busy || players.length < 4} onClick={kotcStart}>Start round 1</button>
          </>
        ) : (
          <>
            <p className="text-[15px] text-muted">Round {lastRound} {lastDone ? 'is scored.' : 'is in play. Enter every score to make the next round.'}{option && ` About ${option.rounds} rounds fit in your time.`}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn-primary min-h-[48px] flex-1 px-5" disabled={busy || !lastDone || event.status === 'completed'} onClick={kotcNext}>Make round {lastRound + 1}</button>
              <button className="btn-ghost min-h-[48px] px-5 text-sm font-bold" onClick={clear}>Start over</button>
            </div>
          </>
        )
      ) : fixtures.length > 0 ? (
        <>
          <p className="text-[15px] text-muted">{lastRound} rounds, {fixtures.length} games on {event.courts} court{event.courts > 1 ? 's' : ''}. {scored} scored.</p>
          <button className="btn-ghost mt-4 min-h-[44px] w-full text-sm font-bold" onClick={clear}>Clear the draw</button>
        </>
      ) : !option ? (
        <p className="text-[15px] text-muted">Add players first.</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Rounds" hint={`${option.rounds} fit in your time${option.fullRotationRounds ? `; full rotation is ${option.fullRotationRounds}` : ''}`}>
              <input type="number" min={1} max={60} className="input" value={r} onChange={e => setRounds(Math.max(1, Math.min(60, +e.target.value || 1)))} />
            </Field>
            <div className="flex items-end"><button className="btn-ghost min-h-[52px] w-full text-sm font-bold" onClick={() => setSeed(s => s + 1)}>Shuffle</button></div>
          </div>
          {preview?.error && <Notice kind="error" className="mt-4">{preview.error}</Notice>}
          {Array.isArray(preview) && (
            <>
              <DrawSummary list={preview} players={players} />
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-bold text-secondary">Preview round 1</summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {preview.filter(f => f.round === 1).map(f => <GameCard key={f.court} fixture={{ ...f, status: 'scheduled' }} names={names} />)}
                </div>
              </details>
              <button className="btn-primary mt-4 w-full" disabled={busy} onClick={() => save(preview)}>Save draw</button>
            </>
          )}
        </>
      )}
    </Section>
  )
}

function DrawSummary({ list, players }) {
  const games = new Map(players.map(p => [p.id, 0]))
  for (const f of list) for (const p of [f.a1, f.a2, f.b1, f.b2]) if (p) games.set(p, games.get(p) + 1)
  const g = [...games.values()]
  const lo = Math.min(...g), hi = Math.max(...g)
  return <p className="mt-4 text-sm text-muted">{list.length} games. Everyone plays {lo === hi ? lo : `${lo} or ${hi}`} game{hi === 1 ? '' : 's'}.</p>
}

// ── 5. Play: status, scoring link, scores, standings ───────────────────
function Play({ event, community, players, fixtures, links, patch, reload, fail }) {
  const fmt = FORMATS[event.format]
  const names = useMemo(() => namesOf(players), [players])
  const rows = useMemo(() => standings(event.format, players, fixtures), [event.format, players, fixtures])
  const sitOuts = useMemo(() => sitOutsByRound(players, fixtures), [players, fixtures])
  const rounds = [...new Set(fixtures.map(f => f.round))].sort((a, b) => a - b)
  const [open, setOpen] = useState(null)
  if (!fixtures.length) return null

  const STATUS = [['draft', 'Draft', 'Only you'], ['live', 'Live', community.status === 'approved' ? 'On your public page' : 'Public once approved'], ['completed', 'Final', 'Results stay up']]
  return (
    <Section step={5} title="Play">
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Who can see this event">
        {STATUS.map(([id, label, hint]) => (
          <button key={id} aria-pressed={event.status === id} onClick={() => patch({ status: id })}
            className={`rounded-3xl border-[1.5px] px-3 py-3 text-left transition ${event.status === id ? 'border-transparent bg-interactive text-inverse' : 'border-border text-primary hover:border-border-strong'}`}>
            <span className="block text-sm font-extrabold uppercase tracking-[0.08em]">{label}</span>
            <span className={`mt-0.5 block text-xs ${event.status === id ? 'opacity-80' : 'text-muted'}`}>{hint}</span>
          </button>
        ))}
      </div>

      <div className="mt-5">
        <Toggle checked={event.score_link_on} onChange={on => patch({ score_link_on: on })} label="Scoring link"
          hint="Players at the courts can enter their own scores without signing in, while the event is Live." />
        {event.score_link_on && links && (
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton text={scoreUrl(event.id, links.score_token)} label="Copy scoring link" />
            {event.status !== 'live' && <span className="self-center text-sm text-muted">Works once the event is Live.</span>}
          </div>
        )}
      </div>

      <div className="mt-6 space-y-6">
        {rounds.map(r => (
          <div key={r}>
            <h3 className="mb-2 text-sm font-extrabold uppercase tracking-[0.1em] text-primary">Round {r}</h3>
            {sitOuts.get(r)?.length > 0 && <p className="-mt-1 mb-2 text-sm text-muted">Sitting out: {sitOuts.get(r).join(', ')}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {fixtures.filter(f => f.round === r).map(f => (
                open === f.id
                  ? <ScoreEntry key={f.id} fixture={f} event={event} names={names} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); reload() }} fail={fail} />
                  : <button key={f.id} className="text-left" onClick={() => setOpen(f.id)} aria-label={`Enter score, round ${r} court ${f.court}`}><GameCard fixture={f} names={names} /></button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <h3 className="mb-2 mt-8 text-sm font-extrabold uppercase tracking-[0.1em] text-primary">Standings</h3>
      <StandingsTable rows={rows} rankBy={fmt.rankBy} unit={fmt.fixedTeams ? 'Team' : 'Player'} />
      {fmt.rankBy === 'court' && <p className="mt-2 text-xs text-muted">Court points: a win on court 1 of {event.courts} is worth {event.courts}, on the bottom court 1.</p>}
    </Section>
  )
}

export function ScoreEntry({ fixture: f, event, names, onClose, onSaved, fail, save }) {
  const [a, setA] = useState(f.score_a ?? '')
  const [b, setB] = useState(f.score_b ?? '')
  const [err, setErr] = useState(null)
  const n = (id) => names.get(id) || 'Player'
  const sideA = [f.a1, f.a2].filter(Boolean).map(n).join(' & ')
  const sideB = [f.b1, f.b2].filter(Boolean).map(n).join(' & ')

  async function submit(e) {
    e.preventDefault()
    const x = Number(a), y = Number(b)
    const msg = scoreError(event.format, x, y, { pointsTotal: event.points_total, dupr: event.is_dupr })
    if (msg) { setErr(msg); return }
    const { error } = save ? await save(f, x, y) : await supabase.from('ladder_fixtures').update({ score_a: x, score_b: y, status: 'completed' }).eq('id', f.id)
    if (error) setErr(error.message); else onSaved()
  }
  async function clearScore() {
    const { error } = await supabase.from('ladder_fixtures').update({ score_a: null, score_b: null, status: 'scheduled' }).eq('id', f.id)
    if (error) fail(error); else onSaved()
  }
  const input = 'w-20 rounded-2xl border-[1.5px] border-border-strong bg-surface px-3 py-2 text-center text-2xl font-black tabular-nums text-primary'
  return (
    <form onSubmit={submit} className="rounded-[24px] border-[1.5px] border-border-strong bg-surface px-5 py-4">
      <p className="eyebrow mb-3 text-secondary">Court {f.court}</p>
      <label className="flex items-center justify-between gap-3"><span className="min-w-0 text-[15px] font-bold text-primary">{sideA}</span>
        <input autoFocus type="number" inputMode="numeric" min={0} max={99} className={input} value={a} onChange={e => setA(e.target.value)} aria-label={`${sideA} score`} /></label>
      <label className="mt-2 flex items-center justify-between gap-3"><span className="min-w-0 text-[15px] font-bold text-primary">{sideB}</span>
        <input type="number" inputMode="numeric" min={0} max={99} className={input} value={b} onChange={e => setB(e.target.value)} aria-label={`${sideB} score`} /></label>
      {err && <p role="alert" className="mt-2 text-sm text-error">{err}</p>}
      <div className="mt-3 flex items-center gap-3">
        <button className="btn-primary min-h-[44px] flex-1">Save</button>
        <button type="button" className="min-h-[44px] text-sm font-bold text-muted underline underline-offset-4" onClick={onClose}>Cancel</button>
        {f.status === 'completed' && !save && <button type="button" className="min-h-[44px] text-sm font-bold text-error underline underline-offset-4" onClick={clearScore}>Clear</button>}
      </div>
    </form>
  )
}

// ── 6. DUPR file and delete ────────────────────────────────────────────
function Finish({ event, community, players, fixtures, fail, ok, onDeleted }) {
  const done = fixtures.filter(f => f.status === 'completed')
  const duprId = (pid) => players.find(p => p.id === pid)?.dupr_id || ''

  function download() {
    const csv = buildDuprCsv({ event, players, fixtures, duprId, clubId: community.dupr_club_id || '' })
    const missing = missingDuprIds({ players, fixtures, duprId })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `${event.name.replace(/[^\w-]+/g, '_')}_${event.event_date || 'results'}_dupr.csv`
    a.click()
    if (missing.length) fail(`Downloaded, but DUPR IDs are missing for ${missing.join(', ')}. Add them above and download again.`)
    else if (!community.dupr_club_id) fail('Downloaded without a club ID. Add your DUPR club ID under Edit on your community page.')
    else ok(`Downloaded ${done.length} games in DUPR bulk-upload format.`)
  }
  async function remove() {
    if (!window.confirm(`Delete “${event.name}” with its players, fixtures and scores? This can’t be undone.`)) return
    const { error } = await supabase.from('ladder_events').delete().eq('id', event.id)
    if (error) fail(error); else onDeleted()
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
      {event.is_dupr
        ? <button className="btn-ghost min-h-[48px] px-5 text-sm font-bold" disabled={!done.length} onClick={download}>DUPR upload file</button>
        : <span />}
      <button className="text-sm font-bold text-error underline underline-offset-4" onClick={remove}>Delete event</button>
    </div>
  )
}
