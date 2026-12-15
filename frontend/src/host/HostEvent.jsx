import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabase.js'
import {
  FORMATS, planEvent, generateDraw, kotcNextRound, standings, scoreError,
  americanoTarget, GAME_MINUTES
} from '../lib/formats.js'
import { parseRoster, freshRows, rowsFromSignups, teamsFromRoster, sitOutsByRound } from '../lib/roster.js'
import { buildDuprCsv, missingDuprIds } from '../lib/duprCsv.js'
import { eventUrl, signupUrl, scoreUrl } from '../lib/communities.js'
import { useLadder, namesOf, fmtEventDate, GameCard, StandingsTable } from '../components/ladder/parts.jsx'
import { HostShell, Field, Notice, CopyButton, Toggle, Section } from './ui.jsx'

const FORMAT_ORDER = ['rotating', 'americano', 'kotc', 'doubles', 'singles']
const gameMinutesOf = (event) => (event.format === 'americano' && event.points_total ? Math.round(event.points_total * 0.6) : (event.game_minutes || GAME_MINUTES[11]))

// One event, two modes. Before the draw: set-up steps in order. After the
// draw it's match day: Play leads (rounds, scoring, standings) and set-up
// folds into one row (docs/design-principles.md: on match day the screen
// leads with scoring).
export default function HostEvent({ eventId, community, onBack, onSignOut }) {
  const [event, setEvent] = useState(null)
  const [links, setLinks] = useState(null)
  const [signups, setSignups] = useState([])
  const [msg, setMsg] = useState(null)
  const [setupOpen, setSetupOpen] = useState(false)
  const { players, fixtures, loading, reload } = useLadder(eventId)

  const loadEvent = useCallback(async () => {
    const [{ data: e }, { data: l }] = await Promise.all([
      supabase.from('ladder_events').select('*').eq('id', eventId).single(),
      supabase.from('ladder_event_links').select('*').eq('event_id', eventId).maybeSingle()
    ])
    setEvent(e); setLinks(l)
  }, [eventId])
  const loadSignups = useCallback(async () => {
    const { data } = await supabase.from('ladder_signups').select('*').eq('event_id', eventId).order('created_at')
    setSignups(data || [])
  }, [eventId])
  useEffect(() => { loadEvent(); loadSignups() }, [loadEvent, loadSignups])

  async function patch(p) {
    const { data, error } = await supabase.from('ladder_events').update(p).eq('id', eventId).select('*').single()
    if (error) { setMsg({ kind: 'error', text: error.message }); return false }
    setEvent(data); setMsg(null); return true
  }
  const fail = (e) => setMsg({ kind: 'error', text: e?.message || String(e) })
  const ok = (text) => setMsg({ kind: 'ok', text })

  if (!event || loading) return <HostShell onBack={onBack} onSignOut={onSignOut}><p className="text-center text-sm text-muted">Loading…</p></HostShell>

  const fmt = FORMATS[event.format]
  const drawn = fixtures.length > 0
  const isPublic = community.status === 'approved' && event.status !== 'draft'
  const missing = event.is_dupr ? players.filter(p => !p.dupr_id).length : 0
  const common = { event, community, players, fixtures, signups, patch, reload, reloadSignups: loadSignups, fail, ok, drawn }

  return (
    <HostShell onBack={onBack} onSignOut={onSignOut} wide>
      <h1 className="heading-lg text-primary">{event.name}</h1>
      <p className="mt-1 text-sm text-muted">{[fmtEventDate(event.event_date), fmt.short, event.is_dupr ? 'DUPR' : null, `${players.length} players`].filter(Boolean).join(' · ')}</p>
      {isPublic && (
        <div className="mt-3 flex flex-wrap gap-2">
          <a className="btn-ghost min-h-[44px] px-4 text-sm font-bold" href={`/c/${community.slug}/${event.id}`} target="_blank" rel="noreferrer">Open public page</a>
          <CopyButton text={eventUrl(community.slug, event.id)} label="Copy page link" />
        </div>
      )}
      {msg && <Notice kind={msg.kind} className="mt-4">{msg.text}</Notice>}

      {drawn ? (
        <div className="mt-6 space-y-5">
          <Play {...common} links={links} />
          <section className="card">
            <button className="flex w-full items-center justify-between gap-3 text-left" aria-expanded={setupOpen} onClick={() => setSetupOpen(v => !v)}>
              <span className="min-w-0">
                <span className="block text-lg font-extrabold tracking-tight text-primary">Setup</span>
                <span className="mt-0.5 block truncate text-sm text-muted">
                  {[fmt.short, event.is_dupr ? 'DUPR' : null, `${players.length} players`, `${event.courts} court${event.courts > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}
                </span>
                {missing > 0 && <span className="mt-0.5 block text-sm font-bold text-error">{missing} missing DUPR ID{missing > 1 ? 's' : ''}</span>}
              </span>
              <span aria-hidden="true" className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border-[1.5px] border-border text-primary transition ${setupOpen ? 'rotate-180' : ''}`}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
              </span>
            </button>
          </section>
          {setupOpen && <>
            <Details {...common} />
            <Players {...common} links={links} />
            <Draw {...common} />
          </>}
          <Finish {...common} onDeleted={onBack} />
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          <Details {...common} step={1} />
          <Planner {...common} step={2} />
          <Players {...common} links={links} step={3} />
          <Draw {...common} step={4} />
          <Finish {...common} onDeleted={onBack} />
        </div>
      )}
    </HostShell>
  )
}

// ── Event details and format ───────────────────────────────────────────
function Details({ event, drawn, patch, step }) {
  const [form, setForm] = useState({ name: event.name, event_date: event.event_date || '', venue: event.venue || '' })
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
    <Section step={step} title="Event">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><input className="input" maxLength={80} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></Field>
        <Field label="Date" hint={fmtEventDate(form.event_date) || null}><input type="date" className="input" value={form.event_date} onChange={e => setForm(f => ({ ...f, event_date: e.target.value }))} /></Field>
        <div className="sm:col-span-2"><Field label="Venue"><input className="input" maxLength={160} value={form.venue} onChange={e => setForm(f => ({ ...f, venue: e.target.value }))} /></Field></div>
      </div>
      {dirty && <button className="btn-primary mt-4 w-full" onClick={() => patch({ name: form.name.trim() || 'Ladder', event_date: form.event_date || null, venue: form.venue.trim() || null })}>Save details</button>}

      {drawn ? (
        <div className="mt-6 rounded-3xl bg-surface-alt px-5 py-4">
          <p className="eyebrow text-muted">Format</p>
          <p className="mt-1 text-[15px] font-extrabold text-primary">{FORMATS[event.format].label}</p>
          <p className="mt-0.5 text-sm text-muted">Clear the draw to change the format.</p>
        </div>
      ) : (
        <fieldset className="mt-6">
          <legend className="mb-2 ml-4 text-xs font-bold uppercase tracking-[0.08em] text-muted">Format</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {FORMAT_ORDER.map(f => (
              <button key={f} type="button" aria-pressed={event.format === f} onClick={() => chooseFormat(f)}
                className={`rounded-3xl border-[1.5px] px-4 py-3 text-left transition ${event.format === f ? 'border-transparent bg-interactive text-inverse' : 'border-border text-primary hover:border-border-strong'}`}>
                <span className="block text-[15px] font-extrabold">{FORMATS[f].label}</span>
                <span className={`mt-0.5 block text-sm ${event.format === f ? 'opacity-85' : 'text-muted'}`}>{FORMATS[f].blurb}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-6 space-y-4">
        <Toggle checked={event.is_dupr} onChange={setDupr} label="DUPR event"
          hint={event.is_dupr ? 'Players give their DUPR ID at sign-up, and you can download the DUPR upload file.' : 'Played for fun: no DUPR IDs needed.'} />
        {event.format === 'americano' && (
          <Field label="Points per game" hint={event.is_dupr ? 'Odd, so every game has a winner (DUPR takes no ties).' : 'The two scores add up to this. Ties count.'}>
            <input type="number" inputMode="numeric" min={4} max={99} className="input" value={event.points_total ?? ''} disabled={drawn}
              onChange={e => patch({ points_total: e.target.value ? Math.max(4, Math.min(99, +e.target.value)) : null })} />
          </Field>
        )}
      </div>
    </Section>
  )
}

// ── Courts and time ────────────────────────────────────────────────────
function Planner({ event, players, patch, step }) {
  const fmt = FORMATS[event.format]
  const minUnits = fmt.perSide === 1 || fmt.fixedTeams ? 2 : 4
  const roster = fmt.fixedTeams ? Math.floor(players.length / 2) : players.length
  const [expected, setExpected] = useState('')
  const [maxCourts, setMaxCourts] = useState(Math.max(event.courts, 4))
  const units = roster >= minUnits ? roster : (+expected || (fmt.fixedTeams ? 8 : 16))
  const minutes = event.time_window_minutes || 120
  const gameMin = gameMinutesOf(event)
  const plan = useMemo(() => planEvent({ format: event.format, units, courts: maxCourts, minutes, gameMinutes: gameMin }), [event.format, units, maxCourts, minutes, gameMin])
  const unitWord = fmt.fixedTeams ? 'teams' : 'players'
  const usable = plan.options.length

  return (
    <Section step={step} title="Courts and time">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Courts available"><input type="number" inputMode="numeric" min={1} max={12} className="input" value={maxCourts} onChange={e => setMaxCourts(Math.max(1, Math.min(12, +e.target.value || 1)))} /></Field>
        <Field label="Time (minutes)"><input type="number" inputMode="numeric" min={15} max={720} step={15} className="input" value={minutes} onChange={e => patch({ time_window_minutes: Math.max(15, Math.min(720, +e.target.value || 15)) })} /></Field>
        {event.format === 'americano'
          ? <Field label="Minutes per game" hint="From the points total"><input className="input" value={gameMin} readOnly /></Field>
          : <Field label="Minutes per game" hint="A game to 11 takes about 15"><input type="number" inputMode="numeric" min={3} max={90} className="input" value={event.game_minutes || 15} onChange={e => patch({ game_minutes: Math.max(3, Math.min(90, +e.target.value || 15)) })} /></Field>}
      </div>
      {roster < minUnits && (
        <div className="mt-4"><Field label={`${unitWord} expected`} hint="Until the roster is in"><input type="number" inputMode="numeric" min={2} max={200} className="input" value={expected} placeholder={String(units)} onChange={e => setExpected(e.target.value)} /></Field></div>
      )}

      {usable === 0 ? (
        <p className="mt-4 text-sm text-muted">Not enough {unitWord} for one game yet.</p>
      ) : (
        <>
          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {plan.options.map(o => {
              const best = o.courts === plan.recommended.courts
              const using = event.courts === o.courts
              return (
                <li key={o.courts} className={`rounded-3xl border-[1.5px] px-4 py-3 ${best ? 'border-border-strong' : 'border-border'}`}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[15px] font-extrabold text-primary">
                      {o.courts} court{o.courts > 1 ? 's' : ''}
                      {best && <span className="ml-2 rounded-full bg-lime px-2 py-0.5 align-middle text-[10px] font-extrabold uppercase tracking-[0.08em] text-on-lime">Best</span>}
                    </p>
                    {using
                      ? <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-secondary">Using</span>
                      : <button className="min-h-[40px] rounded-full border-[1.5px] border-border-strong px-4 text-sm font-bold text-primary" onClick={() => patch({ courts: o.courts })}>Use</button>}
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {o.rounds} rounds · {o.gamesEach} games each · {o.sittingOut ? `${o.sittingOut} sit out a round` : 'nobody sits out'}
                  </p>
                  {event.format !== 'kotc' && (
                    <p className="mt-0.5 text-sm text-muted">{o.completesRotation ? 'Everyone meets everyone' : `Full rotation needs ${o.fullRotationRounds} rounds (${Math.round(o.fullRotationMinutes)} min)`}</p>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-sm text-muted">
            {units} {unitWord} in {minutes} minutes, about {plan.slotMinutes} minutes a round with changeover.
            {usable < maxCourts && ` ${usable === 1 ? 'Only 1 court' : `Only ${usable} courts`} can be filled with ${units} ${unitWord}.`}
          </p>
        </>
      )}
    </Section>
  )
}

// ── Players: one list, sign-ups waiting on top ─────────────────────────
function Players({ event, players, signups, links, drawn, patch, reload, reloadSignups, fail, ok, step }) {
  const fmt = FORMATS[event.format]
  const [paste, setPaste] = useState('')
  const waiting = signups.filter(s => !s.ladder_player_id)
  const phoneOf = useMemo(() => new Map(signups.filter(s => s.ladder_player_id).map(s => [s.ladder_player_id, s.phone])), [signups])
  const missing = event.is_dupr ? players.filter(p => !p.dupr_id).length : 0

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
    reload(); reloadSignups()
  }
  async function remove(p) {
    const { error } = await supabase.from('ladder_players').delete().eq('id', p.id)
    if (error) fail(error.message.includes('foreign key') ? `${p.name} is in the draw. Clear the draw first.` : error); else { reload(); reloadSignups() }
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

  const share = links && signupUrl(event.id, links.signup_token)
  const heading = (
    <span className="text-right text-sm font-bold text-muted">
      {players.length}{missing > 0 && <span className="block text-xs font-bold text-error">{missing} missing DUPR ID{missing > 1 ? 's' : ''}</span>}
    </span>
  )

  return (
    <Section step={step} title="Players" right={heading}>
      <Toggle checked={event.signup_open} onChange={on => patch({ signup_open: on })} label="Sign-up link"
        hint={`Players add their name and phone${event.is_dupr ? ' and DUPR ID' : ''}${fmt.fixedTeams ? ', and their partner' : ''}. Only you see the phone numbers.`} />
      {event.signup_open && share && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <CopyButton text={share} label="Copy link" className="w-full justify-center" />
          <a className="btn-ghost inline-flex min-h-[44px] w-full items-center justify-center px-4 text-sm font-bold" href={`https://wa.me/?text=${encodeURIComponent(`Sign up for ${event.name}: ${share}`)}`} target="_blank" rel="noreferrer">WhatsApp</a>
        </div>
      )}

      {waiting.length > 0 && (
        <div className="mt-5 rounded-3xl bg-surface-alt p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-extrabold text-primary">{waiting.length} new sign-up{waiting.length > 1 ? 's' : ''}</p>
            {!drawn && <button className="btn-primary min-h-[40px] px-4 text-sm" onClick={() => addRows(rowsFromSignups(waiting))}>Add to roster</button>}
          </div>
          <ul className="mt-2 space-y-1">
            {waiting.map(s => (
              <li key={s.id} className="text-sm">
                <span className="font-bold text-primary">{s.name}</span>
                {s.partner_name && <span className="text-muted"> &amp; {s.partner_name}</span>}
                <span className="block text-xs text-muted tabular-nums">{[s.phone, s.dupr_id].filter(Boolean).join(' · ')}</span>
              </li>
            ))}
          </ul>
          {drawn && <p className="mt-2 text-xs text-muted">Clear the draw to add them.</p>}
        </div>
      )}

      {!drawn && (
        <div className="mt-5">
          <Field label="Add players" hint={fmt.fixedTeams ? 'One team per line: "Jane & Alex". Add a DUPR ID in brackets: "Jane (AB12C3) & Alex".' : 'One per line. Add a DUPR ID after a comma: "Jane Doe, AB12C3". A numbered WhatsApp list works too.'}>
            <textarea rows={4} className="input" value={paste} onChange={e => setPaste(e.target.value)} placeholder={fmt.fixedTeams ? 'e.g. Jane & Alex' : 'e.g. Jane Doe, AB12C3'} />
          </Field>
          <button className="btn-ghost mt-2 min-h-[44px] w-full text-sm font-bold" disabled={!paste.trim()} onClick={async () => { await addRows(parseRoster(paste)); setPaste('') }}>Add to roster</button>
        </div>
      )}

      {players.length > 0 && (
        <ol className="mt-5 divide-y divide-border">
          {players.map((p, i) => (
            <li key={p.id} className={`flex items-center gap-2 py-2 ${fmt.fixedTeams && i % 2 === 1 ? 'border-t-0' : ''}`}>
              <span className="w-7 shrink-0 text-right text-xs font-bold text-muted tabular-nums">{fmt.fixedTeams ? (i % 2 === 0 ? `T${i / 2 + 1}` : '') : i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold text-primary">{p.name}</span>
                {phoneOf.get(p.id) && <a href={`tel:${phoneOf.get(p.id)}`} className="block text-xs text-muted tabular-nums">{phoneOf.get(p.id)}</a>}
              </span>
              {event.is_dupr && (
                <input aria-label={`DUPR ID for ${p.name}`} defaultValue={p.dupr_id || ''} placeholder="Add ID" maxLength={10}
                  className={`w-28 rounded-full border-[1.5px] bg-transparent px-3 py-1.5 text-sm uppercase text-primary placeholder:normal-case placeholder:text-error ${p.dupr_id ? 'border-border' : 'border-error/60'}`}
                  onBlur={e => { if ((e.target.value.trim().toUpperCase() || null) !== (p.dupr_id || null)) setDuprId(p, e.target.value) }} />
              )}
              {!drawn && fmt.fixedTeams && <>
                <button aria-label={`Move ${p.name} up`} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface-alt" onClick={() => move(i, -1)}>↑</button>
                <button aria-label={`Move ${p.name} down`} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface-alt" onClick={() => move(i, 1)}>↓</button>
              </>}
              {!drawn && <button aria-label={`Remove ${p.name}`} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface-alt hover:text-error" onClick={() => remove(p)}>×</button>}
            </li>
          ))}
        </ol>
      )}
      {fmt.fixedTeams && players.length % 2 === 1 && <p className="mt-3 text-sm text-error">Odd number of players: every team needs two.</p>}
    </Section>
  )
}

// ── The draw (before match day), or clearing it (in Setup) ─────────────
function Draw({ event, players, fixtures, drawn, reload, fail, ok, step }) {
  const fmt = FORMATS[event.format]
  const units = fmt.fixedTeams ? Math.floor(players.length / 2) : players.length
  const plan = useMemo(() => planEvent({ format: event.format, units, courts: event.courts, minutes: event.time_window_minutes || 120, gameMinutes: gameMinutesOf(event) }), [event, units])
  const option = plan.options.find(o => o.courts === Math.min(event.courts, plan.options.length)) || plan.options.at(-1)
  const [rounds, setRounds] = useState(null)
  const [seed, setSeed] = useState(1)
  const [busy, setBusy] = useState(false)
  const r = rounds ?? option?.rounds ?? 0
  const scored = fixtures.filter(f => f.status === 'completed').length
  const names = useMemo(() => namesOf(players), [players])

  const preview = useMemo(() => {
    if (drawn || !option || event.format === 'kotc') return null
    try {
      return generateDraw(event.format, { players: players.map(p => p.id), teams: teamsFromRoster(players), courts: event.courts, rounds: r, seed })
    } catch (e) { return { error: e.message } }
  }, [drawn, option, event.format, event.courts, players, r, seed])

  async function save(list) {
    setBusy(true)
    const { error } = await supabase.from('ladder_fixtures').insert(list.map(f => ({ ...f, event_id: event.id })))
    setBusy(false)
    if (error) fail(error); else { ok('Draw saved. Set the event to Live when you start.'); reload() }
  }
  async function clear() {
    if (!window.confirm(scored ? `Clear the draw and its ${scored} scores?` : 'Clear the draw?')) return
    const { error } = await supabase.from('ladder_fixtures').delete().eq('event_id', event.id)
    if (error) fail(error); else reload()
  }

  if (drawn) {
    return (
      <Section title="Draw">
        <p className="text-[15px] text-muted">{Math.max(...fixtures.map(f => f.round))} rounds, {fixtures.length} games on {event.courts} court{event.courts > 1 ? 's' : ''}. {scored} scored.</p>
        <button className="btn-ghost mt-4 min-h-[44px] w-full text-sm font-bold" onClick={clear}>{event.format === 'kotc' ? 'Start over' : 'Clear the draw'}</button>
      </Section>
    )
  }

  return (
    <Section step={step} title="Fixtures">
      {!option ? (
        <p className="text-[15px] text-muted">Add players first.</p>
      ) : event.format === 'kotc' ? (
        <>
          <p className="text-[15px] text-muted">Round 1 is a random draw on {option.courts} court{option.courts > 1 ? 's' : ''}, court 1 at the top. After each round, winners move up and losers move down, with new partners. About {option.rounds} rounds fit in your time.</p>
          <button className="btn-primary mt-4 w-full" disabled={busy} onClick={() => { try { save(generateDraw('kotc', { players: players.map(p => p.id), courts: event.courts, seed: Date.now() % 100000 })) } catch (e) { fail(e) } }}>Start round 1</button>
        </>
      ) : (
        <>
          <div className="grid grid-cols-[1fr_auto] items-end gap-3">
            <Field label="Rounds" hint={`${option.rounds} fit in your time${option.fullRotationRounds ? `; a full rotation is ${option.fullRotationRounds}` : ''}`}>
              <input type="number" inputMode="numeric" min={1} max={60} className="input" value={r} onChange={e => setRounds(Math.max(1, Math.min(60, +e.target.value || 1)))} />
            </Field>
            <button className="btn-ghost mb-[1.375rem] min-h-[52px] px-5 text-sm font-bold" onClick={() => setSeed(s => s + 1)}>Shuffle</button>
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

// ── Play: status, rounds and scores, standings ─────────────────────────
function Play({ event, community, players, fixtures, links, patch, reload, fail }) {
  const fmt = FORMATS[event.format]
  const names = useMemo(() => namesOf(players), [players])
  const rows = useMemo(() => standings(event.format, players, fixtures), [event.format, players, fixtures])
  const sitOuts = useMemo(() => sitOutsByRound(players, fixtures), [players, fixtures])
  const rounds = [...new Set(fixtures.map(f => f.round))].sort((a, b) => b - a) // newest first
  const [open, setOpen] = useState(null)
  const [busy, setBusy] = useState(false)
  const lastRound = rounds[0]
  const left = fixtures.filter(f => f.round === lastRound && f.status !== 'completed').length

  // The next unscored game after `f`, in round then court order.
  const nextAfter = (f) => fixtures
    .filter(x => x.status !== 'completed' && x.id !== f.id)
    .sort((a, b) => a.round - b.round || a.court - b.court)
    .find(x => x.round > f.round || (x.round === f.round && x.court > f.court))?.id ?? null

  async function nextRound() {
    setBusy(true)
    try {
      const list = kotcNextRound(players.map(p => p.id), fixtures)
      const { error } = await supabase.from('ladder_fixtures').insert(list.map(f => ({ ...f, event_id: event.id })))
      if (error) throw error
      reload()
    } catch (e) { fail(e) }
    setBusy(false)
  }

  const STATUS = [['draft', 'Draft', 'Only you'], ['live', 'Live', community.status === 'approved' ? 'On your page' : 'Public once approved'], ['completed', 'Final', 'Results stay up']]
  return (
    <>
      <section className="card">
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
            hint="Players at the courts enter their own scores, no sign-in. Works while the event is Live." />
          {event.score_link_on && links && <CopyButton text={scoreUrl(event.id, links.score_token)} label="Copy scoring link" className="mt-3" />}
        </div>
      </section>

      {event.format === 'kotc' && event.status !== 'completed' && (
        left > 0
          ? <button disabled className="min-h-[52px] w-full rounded-full border-[1.5px] border-dashed border-border-strong text-sm font-bold text-muted">Round {lastRound + 1}: {left} game{left > 1 ? 's' : ''} left to score</button>
          : <button className="btn-primary w-full" disabled={busy} onClick={nextRound}>Make round {lastRound + 1}</button>
      )}

      <div className="space-y-6">
        {rounds.map(r => (
          <section key={r} aria-label={`Round ${r}`}>
            <h2 className="mb-2 text-sm font-extrabold uppercase tracking-[0.1em] text-primary">Round {r}</h2>
            {sitOuts.get(r)?.length > 0 && <p className="-mt-1 mb-2 text-sm text-muted">Sitting out: {sitOuts.get(r).join(', ')}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              {fixtures.filter(f => f.round === r).map(f => (
                open === f.id
                  ? <ScoreEntry key={f.id} fixture={f} event={event} names={names} onClose={() => setOpen(null)} fail={fail}
                      onSaved={() => { setOpen(nextAfter(f)); reload() }} />
                  : <button key={f.id} className="rounded-[24px] text-left" onClick={() => setOpen(f.id)} aria-label={`${f.status === 'completed' ? 'Change' : 'Enter'} score, round ${r} court ${f.court}`}>
                      <GameCard fixture={f} names={names} cta={f.status === 'completed' ? null : 'Enter score'} />
                    </button>
              ))}
            </div>
          </section>
        ))}
      </div>

      <section className="card">
        <h2 className="mb-3 text-lg font-extrabold tracking-tight text-primary">Standings</h2>
        <StandingsTable rows={rows} rankBy={fmt.rankBy} unit={fmt.fixedTeams ? 'Team' : 'Player'} />
        {fmt.rankBy === 'court' && <p className="mt-2 text-xs text-muted">Court points: a win on court 1 of {event.courts} is worth {event.courts}, on the bottom court 1.</p>}
      </section>
    </>
  )
}

// Score entry, shared with the public scoring page (which passes `save`).
export function ScoreEntry({ fixture: f, event, names, onClose, onSaved, fail, save }) {
  const [a, setA] = useState(f.score_a ?? '')
  const [b, setB] = useState(f.score_b ?? '')
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const n = (id) => names.get(id) || 'Player'
  const sideA = [f.a1, f.a2].filter(Boolean).map(n).join(' & ')
  const sideB = [f.b1, f.b2].filter(Boolean).map(n).join(' & ')
  const digits = (v) => v.replace(/\D/g, '').slice(0, 2)

  async function submit(e) {
    e.preventDefault()
    if (a === '' || b === '') { setErr('Enter both scores.'); return }
    const x = Number(a), y = Number(b)
    const msg = scoreError(event.format, x, y, { pointsTotal: event.points_total, dupr: event.is_dupr })
    if (msg) { setErr(msg); return }
    setBusy(true)
    const { error } = save ? await save(f, x, y) : await supabase.from('ladder_fixtures').update({ score_a: x, score_b: y, status: 'completed' }).eq('id', f.id)
    setBusy(false)
    if (error) setErr(error.message); else onSaved()
  }
  async function clearScore() {
    const { error } = await supabase.from('ladder_fixtures').update({ score_a: null, score_b: null, status: 'scheduled' }).eq('id', f.id)
    if (error) fail(error); else onSaved()
  }
  const box = 'mt-1.5 w-full rounded-2xl border-[1.5px] border-border-strong bg-bg px-4 py-3 text-center text-[2rem] font-black leading-none tabular-nums text-primary focus:outline-none focus:ring-2 focus:ring-interactive'
  return (
    <form onSubmit={submit} className="rounded-[24px] border-[1.5px] border-border-strong bg-surface px-5 py-4 sm:col-span-2">
      <p className="eyebrow mb-3 text-secondary">Round {f.round} · Court {f.court}</p>
      <div className="grid grid-cols-2 gap-3">
        <label className="block min-w-0"><span className="block truncate text-sm font-bold text-primary">{sideA}</span>
          <input autoFocus inputMode="numeric" pattern="[0-9]*" className={box} value={a} onChange={e => setA(digits(e.target.value))} aria-label={`${sideA} score`} /></label>
        <label className="block min-w-0"><span className="block truncate text-sm font-bold text-primary">{sideB}</span>
          <input inputMode="numeric" pattern="[0-9]*" className={box} value={b} onChange={e => setB(digits(e.target.value))} aria-label={`${sideB} score`} /></label>
      </div>
      {event.format === 'americano' && event.points_total && <p className="mt-2 text-xs text-muted">The two scores add up to {event.points_total}.</p>}
      {err && <p role="alert" className="mt-2 text-sm text-error">{err}</p>}
      <div className="mt-4 flex items-center gap-4">
        <button className="btn-primary min-h-[48px] flex-1" disabled={busy}>{busy ? 'Saving…' : 'Save score'}</button>
        <button type="button" className="min-h-[44px] text-sm font-bold text-muted underline underline-offset-4" onClick={onClose}>Cancel</button>
        {f.status === 'completed' && !save && <button type="button" className="min-h-[44px] text-sm font-bold text-error underline underline-offset-4" onClick={clearScore}>Clear</button>}
      </div>
    </form>
  )
}

// ── DUPR file and delete ───────────────────────────────────────────────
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
    if (missing.length) fail(`Downloaded, but DUPR IDs are missing for ${missing.join(', ')}. Add them in Setup and download again.`)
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
      <button className="min-h-[44px] text-sm font-bold text-error underline underline-offset-4" onClick={remove}>Delete event</button>
    </div>
  )
}
