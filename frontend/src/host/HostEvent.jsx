import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../supabase.js'
import {
  FORMATS, planEvent, generateDraw, kotcNextRound, standings,
  eventGameMinutes, eventSlotMinutes
} from '../lib/formats.js'
import { currentRound } from '../lib/ladder.js'
import { firstOpenRound, rosterDrift, groupForNewcomer, redrawFrom, tablePlayers, activeOnly } from '../lib/redraw.js'
import { fmtClock, toMinutes, windowMinutes, fmtDuration, roundStart } from '../lib/clock.js'
import { roundText, standingsText, signupText, whatsappUrl } from '../lib/share.js'
import { parseRoster, freshRows, rowsFromSignups, teamsFromRoster, sitOutsByRound } from '../lib/roster.js'
import { buildDuprCsv, missingDuprIds } from '../lib/duprCsv.js'
import { GROUP_FORMATS, hasGroups, planGroups, drawGroups, groupTables, proposeFinalists, drawFinals, groupLetter, finalTable, seedsFromFinal } from '../lib/stages.js'
import { GroupResults } from '../components/ladder/groups.jsx'
import { eventUrl, signupUrl, scoreUrl, courtScoreUrl } from '../lib/communities.js'
import { useLadder, namesOf, fmtEventDate, GameCard, StandingsTable } from '../components/ladder/parts.jsx'
import DateInput from '../components/DateInput.jsx'
import ScoreSheet from '../components/ladder/ScoreSheet.jsx'
import CourtGames, { useCourtChoice } from '../components/ladder/CourtGames.jsx'
import { HostShell, Field, Notice, CopyButton, Toggle, Section } from './ui.jsx'

const FORMAT_ORDER = ['rotating', 'americano', 'kotc', 'doubles', 'singles']
const groupsText = (event) => (hasGroups(event) ? `${event.group_count} groups + final` : null)
const gameMinutesOf = eventGameMinutes
const timeRange = (event) => (event.start_time && event.end_time ? `${fmtClock(event.start_time)} to ${fmtClock(event.end_time)}` : event.start_time ? `from ${fmtClock(event.start_time)}` : null)
const doneBy = (event, minutesUsed) => (event.start_time && minutesUsed ? `, done about ${fmtClock(toMinutes(event.start_time) + minutesUsed)}` : '')

// One event, two modes. Before the draw: set-up steps in order. After the
// draw it's match day: Play leads (rounds, scoring, standings) and set-up
// folds into one row (docs/design-principles.md: on match day the screen
// leads with scoring).
export default function HostEvent({ eventId, community, onBack, onSignOut }) {
  const [event, setEvent] = useState(null)
  const [notFound, setNotFound] = useState(false)
  const [links, setLinks] = useState(null)
  const [signups, setSignups] = useState([])
  const [msg, setMsg] = useState(null)
  const [setupOpen, setSetupOpen] = useState(false)
  const [basicsFold, setBasicsFold] = useState(null)
  const foldOnOpen = useRef(null)
  const [drawEarly, setDrawEarly] = useState(false)
  const { players, fixtures, loading, reload } = useLadder(eventId)

  const loadEvent = useCallback(async () => {
    const [{ data: e }, { data: l }] = await Promise.all([
      supabase.from('ladder_events').select('*').eq('id', eventId).eq('community_id', community.id).maybeSingle(),
      supabase.from('ladder_event_links').select('*').eq('event_id', eventId).maybeSingle()
    ])
    if (!e) { setNotFound(true); return }
    setEvent(e); setLinks(l)
  }, [eventId, community.id])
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

  if (notFound) {
    return (
      <HostShell onBack={onBack} onSignOut={onSignOut}>
        <Notice kind="error">This event isn't in {community.name}. It may have been deleted.</Notice>
        <button className="btn-ghost mt-4 w-full" onClick={onBack}>Back to {community.name}</button>
      </HostShell>
    )
  }
  if (!event || loading) return <HostShell onBack={onBack} onSignOut={onSignOut}><p className="text-center text-sm text-muted">Loading…</p></HostShell>

  const fmt = FORMATS[event.format]
  const drawn = fixtures.length > 0
  const isPublic = community.status === 'approved' && event.status !== 'draft'
  const missing = event.is_dupr ? players.filter(p => !p.dupr_id).length : 0
  const common = { event, community, players, fixtures, signups, patch, reload, reloadSignups: loadSignups, fail, ok, drawn }
  // Steps 1 and 2 are done once, then the wait for sign-ups can be days.
  // Coming back to an event that has a date or players, they fold into one
  // row so the roster leads. The host can open them again any time.
  // Decided once, when the page opens, so saving a date on a fresh event
  // doesn't fold step 2 away mid-setup.
  if (foldOnOpen.current === null) foldOnOpen.current = Boolean(event.event_date || players.length)
  const basicsFolded = basicsFold ?? foldOnOpen.current
  // Fixtures wait for a roster that fills the courts, so nobody draws with
  // half the sign-ups in. The host can still draw early on purpose.
  const seats = fmt.perSide === 1 || fmt.fixedTeams ? 2 : 4
  const needed = event.courts * seats * (fmt.fixedTeams ? 2 : 1)
  const rosterCount = activeOnly(players).length
  const drawWaiting = rosterCount < needed && !drawEarly
  function doneBasics() {
    setBasicsFold(true)
    requestAnimationFrame(() => document.getElementById('players-step')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  return (
    <HostShell onBack={onBack} onSignOut={onSignOut} wide>
      <h1 className="heading-lg text-primary">{event.name}</h1>
      <p className="mt-1 text-sm text-muted">{[fmtEventDate(event.event_date), timeRange(event), fmt.short, groupsText(event), event.is_dupr ? 'DUPR' : null, `${activeOnly(players).length} players`].filter(Boolean).join(' · ')}</p>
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
                  {[fmt.short, groupsText(event), event.is_dupr ? 'DUPR' : null, `${players.length} players`, `${event.courts} court${event.courts > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}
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
          {basicsFolded ? (
            <BasicsSummary event={event} onOpen={() => setBasicsFold(false)} />
          ) : <>
            <Details {...common} step={1} />
            {hasGroups(event) ? <GroupPlanner {...common} step={2} /> : <Planner {...common} step={2} />}
            <button className="btn-ghost min-h-[48px] w-full text-sm font-bold" onClick={doneBasics}>Done, on to players ↓</button>
          </>}
          <div id="players-step" className="scroll-mt-4"><Players {...common} links={links} step={3} /></div>
          {drawWaiting
            ? <FixturesWaiting have={rosterCount} needed={needed} courts={event.courts} teams={fmt.fixedTeams} onOpen={() => setDrawEarly(true)} />
            : hasGroups(event) ? <GroupDraw {...common} step={4} /> : <Draw {...common} step={4} />}
          <Finish {...common} onDeleted={onBack} />
        </div>
      )}
    </HostShell>
  )
}

// Steps 1 and 2 folded: one quiet "done" row that says what was set, so
// the roster leads while sign-ups come in. Edit opens both steps again.
function BasicsSummary({ event, onOpen }) {
  const fmt = FORMATS[event.format]
  const when = fmtEventDate(event.event_date)
  return (
    <section className="card !py-4">
      <button className="flex w-full items-center gap-3 text-left" aria-expanded="false" onClick={onOpen}>
        <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mint text-on-mint">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-bold uppercase tracking-[0.08em] text-muted">Steps 1 and 2 · Set</span>
          <span className="mt-0.5 block text-[15px] font-bold text-primary">
            {when || <span className="text-error">No date yet</span>}{event.venue ? ` · ${event.venue}` : ''}
          </span>
          <span className="mt-0.5 block text-sm text-muted">
            {[fmt.short, groupsText(event), event.is_dupr ? 'DUPR' : null, `${event.courts} court${event.courts > 1 ? 's' : ''}`, timeRange(event)].filter(Boolean).join(' · ')}
          </span>
        </span>
        <span className="btn-ghost inline-flex min-h-[40px] shrink-0 items-center px-4 text-sm font-bold">Edit</span>
      </button>
    </section>
  )
}

// Step 4 before the roster fills the courts: progress, not a Save button.
function FixturesWaiting({ have, needed, courts, teams, onOpen }) {
  const pct = Math.min(100, Math.round((have / needed) * 100))
  const unit = (n) => teams ? `${n} player${n === 1 ? '' : 's'} (${Math.floor(n / 2)} teams)` : `${n} player${n === 1 ? '' : 's'}`
  return (
    <section className="card !py-4">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-[1.5px] border-border text-sm font-black text-muted">4</span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-bold uppercase tracking-[0.08em] text-muted">Fixtures · Waiting for players</span>
          <span className="mt-0.5 block text-[15px] font-bold text-primary tabular-nums">{have} of {needed} to fill {courts} court{courts > 1 ? 's' : ''}</span>
        </span>
        <button className="btn-ghost inline-flex min-h-[40px] shrink-0 items-center px-4 text-sm font-bold" onClick={onOpen}>Draw now</button>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-alt" role="progressbar" aria-valuemin={0} aria-valuemax={needed} aria-valuenow={have} aria-label="Roster filled">
        <div className="h-full rounded-full bg-mint" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">Opens by itself at {unit(needed)}. Fewer players can still play: Draw now, or lower the courts in step 2.</p>
    </section>
  )
}

// ── Event details and format ───────────────────────────────────────────
function Details({ event, drawn, patch, step }) {
  const [form, setForm] = useState({ name: event.name, event_date: event.event_date || '', venue: event.venue || '' })
  const dirty = form.name !== event.name || form.event_date !== (event.event_date || '') || form.venue !== (event.venue || '')

  function chooseFormat(f) {
    const p = { format: f }
    if (!GROUP_FORMATS.includes(f) && event.group_count) Object.assign(p, { group_count: null, advance_count: null })
    patch(p)
  }
  function setDupr(on) {
    patch({ is_dupr: on })
  }


  return (
    <Section step={step} title="Event">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name"><input className="input" maxLength={80} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></Field>
        <Field label="Date" hint={fmtEventDate(form.event_date) || null}><DateInput value={form.event_date} onChange={e => setForm(f => ({ ...f, event_date: e.target.value }))} /></Field>
        <div className="sm:col-span-2"><Field label="Venue"><input className="input" maxLength={160} value={form.venue} onChange={e => setForm(f => ({ ...f, venue: e.target.value }))} /></Field></div>
      </div>
      {dirty && <button className="btn-primary mt-4 w-full" onClick={() => patch({ name: form.name.trim() || 'Ladder', event_date: form.event_date || null, venue: form.venue.trim() || null })}>Save details</button>}

      {drawn ? (
        <div className="mt-6 rounded-3xl bg-surface-alt px-5 py-4">
          <p className="eyebrow text-muted">Format</p>
          <p className="mt-1 text-[15px] font-extrabold text-primary">{FORMATS[event.format].label}</p>
          {hasGroups(event) && <p className="mt-0.5 text-sm text-muted">{event.group_count} groups, then the top {event.advance_count} of each play a final.</p>}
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
        {!drawn && GROUP_FORMATS.includes(event.format) && <GroupsSetting event={event} patch={patch} />}
        <Toggle checked={event.is_dupr} onChange={setDupr} label="DUPR event"
          hint={event.is_dupr ? 'Players give their DUPR ID at sign-up, and you can download the DUPR upload file.' : 'Played for fun: no DUPR IDs needed.'} />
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
      <div className="grid grid-cols-2 gap-4">
        <TimeFields event={event} patch={patch} minutes={minutes} />
        <Field label="Courts"><input type="number" inputMode="numeric" min={1} max={12} className="input" value={maxCourts} onChange={e => setMaxCourts(Math.max(1, Math.min(12, +e.target.value || 1)))} /></Field>
        <Field label="Game length" hint="Minutes. A game to 11 takes about 15"><input type="number" inputMode="numeric" min={3} max={90} className="input" value={event.game_minutes || 15} onChange={e => patch({ game_minutes: Math.max(3, Math.min(90, +e.target.value || 15)) })} /></Field>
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
                    {o.rounds} rounds · {o.gamesEach} games each · {o.sittingOut ? `${o.sittingOut} sit out a round` : 'nobody sits out'}{doneBy(event, o.minutesUsed)}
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
function Players({ event, community, players, fixtures, signups, links, drawn, patch, reload, reloadSignups, fail, ok, step }) {
  const fmt = FORMATS[event.format]
  const [paste, setPaste] = useState('')
  const waiting = signups.filter(s => !s.ladder_player_id)
  const phoneOf = useMemo(() => new Map(signups.filter(s => s.ladder_player_id).map(s => [s.ladder_player_id, s.phone])), [signups])
  const missing = event.is_dupr ? players.filter(p => !p.dupr_id).length : 0

  async function addRows(rows) {
    const fresh = freshRows(rows, players)
    if (!fresh.length) { ok('Everyone is already on the roster.'); return }
    const start = players.reduce((m, p) => Math.max(m, p.sort_order), 0) + 1
    // After a group draw, late arrivals join the smallest group.
    let roster = players.slice()
    const inserts = fresh.map((r, i) => {
      const row = { event_id: event.id, name: r.name, dupr_id: r.dupr_id || null, sort_order: start + i }
      if (drawn && hasGroups(event)) { row.group_no = groupForNewcomer(roster, event.group_count); roster = [...roster, { active: true, group_no: row.group_no }] }
      return row
    })
    const { data, error } = await supabase.from('ladder_players')
      .insert(inserts)
      .select('id, name')
    if (error) return fail(error)
    const byName = new Map(data.map(p => [p.name.toLowerCase(), p.id]))
    await Promise.all(fresh.filter(r => r.signup_id).map(r =>
      supabase.from('ladder_signups').update({ ladder_player_id: byName.get(r.name.toLowerCase()) }).eq('id', r.signup_id)))
    ok(drawn ? `Added ${fresh.length}. ${event.format === 'kotc' ? 'They join from the next round.' : 'Redraw the rounds still to play to fit them in.'}` : `Added ${fresh.length} to the roster.`)
    reload(); reloadSignups()
  }
  async function remove(p) {
    if (fixtures.some(f => [f.a1, f.a2, f.b1, f.b2].includes(p.id))) {
      if (!window.confirm(`Mark ${p.name} as left? Games they've played still count.`)) return
      const { error } = await supabase.from('ladder_players').update({ active: false }).eq('id', p.id)
      if (error) return fail(error)
      ok(event.format === 'kotc' ? `${p.name} has left. The next round fills their place.` : `${p.name} has left. Redraw the rounds still to play.`)
      return reload()
    }
    const { error } = await supabase.from('ladder_players').delete().eq('id', p.id)
    if (error) fail(error.message.includes('foreign key') ? `${p.name} is in the draw. Clear the draw first.` : error); else { reload(); reloadSignups() }
  }
  async function rejoin(p) {
    const { error } = await supabase.from('ladder_players').update({ active: true }).eq('id', p.id)
    if (error) fail(error); else reload()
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
      {activeOnly(players).length} player{activeOnly(players).length === 1 ? '' : 's'}{missing > 0 && <span className="block text-xs font-bold text-error">{missing} missing DUPR ID{missing > 1 ? 's' : ''}</span>}
    </span>
  )

  return (
    <Section step={step} title="Players" right={heading}>
      <Toggle checked={event.signup_open} onChange={on => patch({ signup_open: on })} label="Sign-up link"
        hint={`Players add their name and phone${event.is_dupr ? ' and DUPR ID' : ''}${fmt.fixedTeams ? ', and their partner' : ''}. Only you see the phone numbers.`} />
      {event.signup_open && share && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <CopyButton text={share} label="Copy link" className="w-full justify-center" />
          <a className="btn-ghost inline-flex min-h-[44px] w-full items-center justify-center px-4 text-sm font-bold" href={whatsappUrl(signupText({ event, club: community.name, url: share, count: activeOnly(players).length + waiting.length }))} target="_blank" rel="noreferrer">WhatsApp</a>
        </div>
      )}
      {event.signup_open && community.status === 'approved' && (
        <div className="mt-4">
          <Toggle checked={!!event.signup_public} onChange={on => patch({ signup_public: on })} label="Sign up from your club page"
            hint={event.signup_public ? 'Anyone who opens your club page can sign up.' : 'Your club page lists this event. Only people with the link can sign up.'} />
        </div>
      )}

      {waiting.length > 0 && (
        <div className="mt-5 rounded-3xl bg-surface-alt p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-extrabold text-primary">{waiting.length} new sign-up{waiting.length > 1 ? 's' : ''}</p>
            {(!drawn || !fmt.fixedTeams) && <button className="btn-primary min-h-[40px] px-4 text-sm" onClick={() => addRows(rowsFromSignups(waiting))}>Add to roster</button>}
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
          {drawn && fmt.fixedTeams && <p className="mt-2 text-xs text-muted">Clear the draw to add teams.</p>}
        </div>
      )}

      {(!drawn || !fmt.fixedTeams) && (
        <div className="mt-5">
          <Field label={drawn ? 'Add a late arrival' : 'Add players'} hint={fmt.fixedTeams ? 'One team per line: "Jane & Alex". Add a DUPR ID in brackets: "Jane (AB12C3) & Alex".' : 'One per line. Add a DUPR ID after a comma: "Jane Doe, AB12C3". A numbered WhatsApp list works too.'}>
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
                <span className={`block truncate text-[15px] font-bold ${p.active === false ? 'text-muted line-through' : 'text-primary'}`}>{p.name}</span>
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
              {p.active === false
                ? <button className="min-h-[40px] rounded-full border-[1.5px] border-border px-3 text-xs font-bold text-primary" onClick={() => rejoin(p)}>Left · undo</button>
                : (!drawn || !fmt.fixedTeams) && <button aria-label={drawn ? `${p.name} has left` : `Remove ${p.name}`} title={drawn ? 'Has left' : 'Remove'} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface-alt hover:text-error" onClick={() => remove(p)}>×</button>}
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
    if (error) return fail(error)
    if (players.some(p => p.group_no)) {
      const { error: e2 } = await supabase.from('ladder_players').update({ group_no: null }).eq('event_id', event.id)
      if (e2) return fail(e2)
    }
    reload()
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
function Play({ event, community, players, fixtures, links, patch, reload, fail, ok }) {
  const fmt = FORMATS[event.format]
  const names = useMemo(() => namesOf(players), [players])
  const shown = useMemo(() => tablePlayers(players, fixtures), [players, fixtures])
  const rows = useMemo(() => standings(event.format, shown, fixtures), [event.format, shown, fixtures])
  const sitOuts = useMemo(() => sitOutsByRound(activeOnly(players), fixtures), [players, fixtures])
  const timeOf = (r) => { const t = roundStart(event.start_time, eventSlotMinutes(event), r); return t == null ? null : fmtClock(t) }
  const [court, setCourt] = useCourtChoice(event.id)
  const [open, setOpen] = useState(null)
  const final = event.status === 'completed'
  const openFixture = final ? null : fixtures.find(f => f.id === open)
  const [busy, setBusy] = useState(false)
  const lastRound = Math.max(...fixtures.map(f => f.round))
  const left = fixtures.filter(f => f.round === lastRound && f.status !== 'completed').length

  async function nextRound() {
    setBusy(true)
    try {
      const list = kotcNextRound(activeOnly(players).map(p => p.id), fixtures)
      const { error } = await supabase.from('ladder_fixtures').insert(list.map(f => ({ ...f, event_id: event.id })))
      if (error) throw error
      reload()
    } catch (e) { fail(e) }
    setBusy(false)
  }

  const STATUS = [['draft', 'Draft', 'Only you'], ['live', 'Live', community.status === 'approved' ? 'On your page' : 'Public once approved'], ['completed', 'Final', 'Scores locked']]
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
          {event.score_link_on && links && <ScoreLinks event={event} links={links} />}
        </div>
        <ShareRow event={event} community={community} players={shown} fixtures={fixtures} rows={rows} names={names} sitOuts={sitOuts} timeOf={timeOf} />
      </section>

      <RosterChange event={event} players={players} fixtures={fixtures} names={names} reload={reload} fail={fail} ok={ok} />

      {hasGroups(event) && <GroupStage event={event} players={shown} fixtures={fixtures} reload={reload} fail={fail} />}

      {event.format === 'kotc' && event.status !== 'completed' && (
        left > 0
          ? <button disabled className="min-h-[52px] w-full rounded-full border-[1.5px] border-dashed border-border-strong text-sm font-bold text-muted">Round {lastRound + 1}: {left} game{left > 1 ? 's' : ''} left to score</button>
          : <button className="btn-primary w-full" disabled={busy} onClick={nextRound}>Make round {lastRound + 1}</button>
      )}

      <section className="card">
        <h2 className="mb-4 text-lg font-extrabold tracking-tight text-primary">Games</h2>
        {final && <p className="mb-4 rounded-3xl bg-surface-alt px-5 py-3 text-sm font-semibold text-primary">This event is Final, so scores are locked. To fix one, set it back to Live first.</p>}
        <CourtGames fixtures={fixtures} names={names} court={court} setCourt={setCourt}
          onScore={final ? undefined : f => setOpen(f.id)} onEdit={final ? undefined : f => setOpen(f.id)}
          timeOf={timeOf} sitOuts={sitOuts} doneHint={final ? null : 'tap to fix'} />
      </section>

      {openFixture && (
        <ScoreSheet key={`${openFixture.id}-${openFixture.updated_at}`} fixture={openFixture} names={names}
          format={event.format}
          onClose={() => setOpen(null)} onSaved={() => { setOpen(null); reload() }} />
      )}

      <section className="card">
        <h2 className="mb-3 text-lg font-extrabold tracking-tight text-primary">Standings</h2>
        {hasGroups(event)
          ? <GroupResults event={event} players={shown} fixtures={fixtures} />
          : <StandingsTable rows={rows} rankBy={fmt.rankBy} unit={fmt.fixedTeams ? 'Team' : 'Player'} />}
        {fmt.rankBy === 'court' && <p className="mt-2 text-xs text-muted">Court points: a win on court 1 of {event.courts} is worth {event.courts}, on the bottom court 1.</p>}
      </section>
    </>
  )
}

// ── Start and finish ───────────────────────────────────────────────────
function TimeFields({ event, patch, minutes }) {
  const w = windowMinutes(event.start_time, event.end_time)
  function set(key, value) {
    const next = { ...event, [key]: value || null }
    const p = { [key]: value || null }
    const m = windowMinutes(next.start_time, next.end_time)
    if (m) p.time_window_minutes = Math.max(15, Math.min(720, m))
    patch(p)
  }
  return (
    <>
      <Field label="Start"><input type="time" className="input" value={(event.start_time || '').slice(0, 5)} onChange={e => set('start_time', e.target.value)} /></Field>
      <Field label="Finish by" hint={w ? `${fmtDuration(Math.min(w, 720))} to play` : `Planning for ${fmtDuration(minutes)}`}>
        <input type="time" className="input" value={(event.end_time || '').slice(0, 5)} onChange={e => set('end_time', e.target.value)} />
      </Field>
    </>
  )
}

// ── Sharing to WhatsApp ────────────────────────────────────────────────
// The event's scoring link, and on request one link per court: each court
// then sees and scores only its own games (the database checks the court).
function ScoreLinks({ event, links }) {
  const [perCourt, setPerCourt] = useState(false)
  const [courtLinks, setCourtLinks] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    if (!perCourt) return
    supabase.rpc('ladder_court_links', { p_event: event.id }).then(({ data, error }) => {
      if (error) setError(error.message); else { setCourtLinks(data || []); setError(null) }
    })
  }, [perCourt, event.id, event.courts])
  const url = (c) => courtScoreUrl(event.id, c.token, c.court)
  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        <CopyButton text={scoreUrl(event.id, links.score_token)} label="Copy link for all courts" />
        <button type="button" aria-expanded={perCourt} onClick={() => setPerCourt(v => !v)}
          className="btn-ghost min-h-[44px] px-4 text-sm font-bold">{perCourt ? 'Hide court links' : 'One link per court'}</button>
      </div>
      {perCourt && (
        <div className="mt-3 rounded-3xl bg-surface-alt p-4">
          <p className="text-sm text-muted">Give each court its own link. It opens on that court's games, and can only score games on that court.</p>
          {error && <p role="alert" className="mt-2 text-sm text-error">{error}</p>}
          {!courtLinks && !error && <p className="mt-3 text-sm text-muted">Loading…</p>}
          {courtLinks && (
            <ul className="mt-3 space-y-2">
              {courtLinks.map(c => (
                <li key={c.court} className="flex items-center gap-2">
                  <span className="min-w-[4.5rem] flex-1 text-[15px] font-extrabold text-primary">Court {c.court}</span>
                  <CopyButton text={url(c)} label="Copy" />
                  <a className="btn-ghost inline-flex min-h-[44px] items-center px-4 text-sm font-bold" target="_blank" rel="noreferrer"
                    href={whatsappUrl(`Scoring for Court ${c.court}, ${event.name}: ${url(c)}`)} aria-label={`Share the Court ${c.court} link on WhatsApp`}>WhatsApp</a>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted">Turning the scoring link off closes every court link too.</p>
        </div>
      )}
    </div>
  )
}

function ShareRow({ event, community, players, fixtures, rows, names, sitOuts, timeOf }) {
  const url = community.status === 'approved' && event.status !== 'draft' ? eventUrl(community.slug, event.id) : null
  const round = currentRound(fixtures) ?? Math.max(...fixtures.map(f => f.round))
  const roundMsg = roundText({ event, names, fixtures, round, sitOuts, url, time: timeOf(round) })
  let tableMsg
  if (hasGroups(event)) {
    const final = finalTable(event.format, players, fixtures, seedsFromFinal(fixtures))
    const plate = finalTable(event.format, players, fixtures, seedsFromFinal(fixtures, 'plate'), 'plate')
    tableMsg = final.length
      ? [standingsText({ event, rows: final, title: 'the final', url: plate.length ? null : url }), plate.length ? standingsText({ event, rows: plate, title: 'the plate', url }) : null].filter(Boolean).join('\n\n')
      : [...groupTables(event.format, players, fixtures).map(t => standingsText({ event, rows: t.rows, title: `group ${groupLetter(t.group)}` })), url ? `Full results: ${url}` : ''].filter(Boolean).join('\n\n')
  } else tableMsg = standingsText({ event, rows, url })
  const btn = 'btn-ghost inline-flex min-h-[44px] w-full items-center justify-center px-4 text-sm font-bold'
  return (
    <div className="mt-5 border-t border-border pt-4">
      <p className="text-sm font-bold text-primary">Share on WhatsApp</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <a className={btn} href={whatsappUrl(roundMsg)} target="_blank" rel="noreferrer">Round {round}</a>
        <a className={btn} href={whatsappUrl(tableMsg)} target="_blank" rel="noreferrer">Standings</a>
      </div>
      {!url && <p className="mt-2 text-xs text-muted">The link to live scores is added once the event is Live.</p>}
    </div>
  )
}

// ── Roster changed after the draw: redraw the rounds still to play ─────
function RosterChange({ event, players, fixtures, names, reload, fail, ok }) {
  const open = firstOpenRound(fixtures)
  const drift = useMemo(() => rosterDrift(players, fixtures, open), [players, fixtures, open])
  const lastRound = Math.max(...fixtures.filter(f => f.stage !== 'final').map(f => f.round))
  const [from, setFrom] = useState(null)
  const [rounds, setRounds] = useState(null)
  const [busy, setBusy] = useState(false)
  const start = from ?? open
  const count = rounds ?? Math.max(1, lastRound - start + 1)

  if (!drift.joined.length && !drift.left.length) return null
  const who = [
    drift.joined.length ? `${drift.joined.map(p => p.name).join(', ')} joined` : null,
    drift.left.length ? `${drift.left.map(p => p.name).join(', ')} left` : null
  ].filter(Boolean).join('; ')
  if (event.format === 'kotc') {
    return <Notice kind="ok">{who}. The next round picks this up.</Notice>
  }
  if (fixtures.some(f => f.stage === 'final')) {
    return <Notice kind="error">{who}, but the final is already drawn. Use Change finalists to make a new final.</Notice>
  }

  async function redraw() {
    setBusy(true)
    try {
      const { remove, add } = redrawFrom({ event, players, fixtures, from: start, rounds: count, seed: Date.now() % 100000, teams: teamsFromRoster(activeOnly(players)) })
      if (remove.length) {
        const { error } = await supabase.from('ladder_fixtures').delete().in('id', remove)
        if (error) throw error
      }
      const { error } = await supabase.from('ladder_fixtures').insert(add.map(f => ({ ...f, event_id: event.id })))
      if (error) throw error
      ok(`Rounds ${start} to ${start + count - 1} redrawn for ${activeOnly(players).length} players.`)
      setFrom(null); setRounds(null)
      reload()
    } catch (e) { fail(e) }
    setBusy(false)
  }

  return (
    <section className="card border-border-strong">
      <h2 className="text-lg font-extrabold tracking-tight text-primary">Roster changed</h2>
      <p className="mt-1 text-sm text-muted">{who}. Redraw the rounds still to play; rounds with scores stay as they are.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Field label="From round" hint={`Round ${open} is the first with no scores`}>
          <input type="number" inputMode="numeric" min={open} max={99} className="input" value={start} onChange={e => setFrom(Math.max(open, Math.min(99, +e.target.value || open)))} />
        </Field>
        <Field label="Rounds">
          <input type="number" inputMode="numeric" min={1} max={40} className="input" value={count} onChange={e => setRounds(Math.max(1, Math.min(40, +e.target.value || 1)))} />
        </Field>
      </div>
      <p className="mt-1 text-xs text-muted">If round {start} is already on court, start from round {start + 1}.</p>
      <button className="btn-primary mt-4 w-full" disabled={busy} onClick={redraw}>Redraw rounds {start} to {start + count - 1}</button>
    </section>
  )
}

// ── Groups and a final ─────────────────────────────────────────────────
function GroupsSetting({ event, patch }) {
  const on = hasGroups(event)
  return (
    <div>
      <Toggle checked={on} onChange={v => patch(v ? { group_count: 2, advance_count: 2 } : { group_count: null, advance_count: null })}
        label="Groups and a final"
        hint="Players are split into groups, each on its own court. The top players from each group then play a final for the title." />
      {on && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field label="Groups">
            <select className="input" value={event.group_count} onChange={e => patch({ group_count: +e.target.value })}>
              {[2, 3, 4].map(n => <option key={n} value={n}>{n} groups</option>)}
            </select>
          </Field>
          <Field label="To the final">
            <select className="input" value={event.advance_count} onChange={e => patch({ advance_count: +e.target.value })}>
              {[1, 2, 3, 4].map(n => <option key={n} value={n}>Top {n} each</option>)}
            </select>
          </Field>
        </div>
      )}
    </div>
  )
}

const gamesText = (lo, hi) => (lo === hi ? `${lo}` : `${lo} or ${hi}`)

function GroupPlanner({ event, players, patch, step }) {
  const [expected, setExpected] = useState('')
  const count = players.length >= 8 ? players.length : (+expected || 12)
  const minutes = event.time_window_minutes || 120
  const gameMin = gameMinutesOf(event)
  const plan = useMemo(() => planGroups({ players: count, groups: event.group_count, advance: event.advance_count, courts: event.courts, minutes, gameMinutes: gameMin }),
    [count, event.group_count, event.advance_count, event.courts, minutes, gameMin])
  const unit = FORMATS[event.format].rankBy === 'points' ? 'points' : 'wins'

  return (
    <Section step={step} title="Courts and time">
      <div className="grid grid-cols-2 gap-4">
        <TimeFields event={event} patch={patch} minutes={minutes} />
        <Field label="Courts"><input type="number" inputMode="numeric" min={1} max={12} className="input" value={event.courts} onChange={e => patch({ courts: Math.max(1, Math.min(12, +e.target.value || 1)) })} /></Field>
        <Field label="Game length" hint="Minutes. A game to 11 takes about 15"><input type="number" inputMode="numeric" min={3} max={90} className="input" value={event.game_minutes || 15} onChange={e => patch({ game_minutes: Math.max(3, Math.min(90, +e.target.value || 15)) })} /></Field>
      </div>
      {players.length < 8 && (
        <div className="mt-4"><Field label="Players expected" hint="Until the roster is in"><input type="number" inputMode="numeric" min={8} max={200} className="input" value={expected} placeholder={String(count)} onChange={e => setExpected(e.target.value)} /></Field></div>
      )}

      {plan.error ? <Notice kind="error" className="mt-4">{plan.error}</Notice> : (
        <>
          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {plan.groups.map(g => (
              <li key={g.group} className="rounded-3xl border-[1.5px] border-border px-4 py-3">
                <p className="text-[15px] font-extrabold text-primary">Group {groupLetter(g.group)} <span className="font-semibold text-muted">· {g.size} players · {g.courts} court{g.courts > 1 ? 's' : ''}</span></p>
                <p className="mt-1 text-sm text-muted">{g.rounds} rounds · {gamesText(g.gamesLo, g.gamesHi)} games each · {g.sittingOut ? `${g.sittingOut} sit out a round` : 'nobody sits out'}</p>
              </li>
            ))}
            <li className="rounded-3xl border-[1.5px] border-border-strong px-4 py-3 sm:col-span-2">
              <p className="text-[15px] font-extrabold text-primary">Final <span className="font-semibold text-muted">· {plan.finalists} players · {plan.finalCourts} court{plan.finalCourts > 1 ? 's' : ''}</span></p>
              <p className="mt-1 text-sm text-muted">
                {plan.finalRounds} rounds{plan.finalists === 4 ? ': everyone partners everyone once' : ''}. Most {unit} takes the title.
              </p>
              {plan.plateSize > 0 && <p className="mt-1 text-sm text-muted">Plate: the next {plan.plateSize} play their own final on the spare court{plan.plateCourts > 1 ? 's' : ''} at the same time.</p>}
            </li>
          </ul>
          <p className="mt-3 text-sm text-muted">{plan.totalRounds} rounds in about {plan.minutesUsed} of your {minutes} minutes, {plan.slotMinutes} minutes a round with changeover{doneBy(event, plan.minutesUsed)}.</p>
          {!plan.fits && <Notice kind="error" className="mt-3">Not enough time for the groups and the final. Add time, or play shorter games.</Notice>}
        </>
      )}
    </Section>
  )
}

function GroupDraw({ event, players, reload, fail, ok, step }) {
  const [seed, setSeed] = useState(1)
  const [busy, setBusy] = useState(false)
  const names = useMemo(() => namesOf(players), [players])
  const plan = useMemo(() => planGroups({ players: players.length, groups: event.group_count, advance: event.advance_count, courts: event.courts, minutes: event.time_window_minutes || 120, gameMinutes: gameMinutesOf(event) }), [players.length, event])
  const draw = useMemo(() => {
    if (plan.error || !plan.fits) return null
    try { return drawGroups(players.map(p => p.id), { groups: event.group_count, courts: event.courts, rounds: plan.groups.map(g => g.rounds), seed }) } catch (e) { return { error: e.message } }
  }, [plan, players, seed, event.group_count, event.courts])

  async function save() {
    setBusy(true)
    try {
      for (let g = 1; g <= event.group_count; g++) {
        const ids = [...draw.assign].filter(([, n]) => n === g).map(([id]) => id)
        const { error } = await supabase.from('ladder_players').update({ group_no: g }).in('id', ids)
        if (error) throw error
      }
      const { error } = await supabase.from('ladder_fixtures').insert(draw.fixtures.map(f => ({ ...f, event_id: event.id })))
      if (error) throw error
      ok('Draw saved. Set the event to Live when you start.')
      reload()
    } catch (e) { fail(e) }
    setBusy(false)
  }

  let body
  if (players.length < 8) body = <p className="text-[15px] text-muted">Add players first: two groups need at least 8.</p>
  else if (plan.error) body = <Notice kind="error">{plan.error}</Notice>
  else if (!plan.fits) body = <p className="text-[15px] text-muted">Not enough time for the groups and the final. Change the time above.</p>
  else if (draw?.error) body = <Notice kind="error">{draw.error}</Notice>
  else {
    const groups = Array.from({ length: event.group_count }, (_, i) => i + 1)
    body = (
      <>
        <p className="text-[15px] text-muted">Players are split into groups at random. Shuffle until you&apos;re happy, then save.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {groups.map(g => {
            const members = [...draw.assign].filter(([, n]) => n === g).map(([id]) => id)
            const courts = [...new Set(draw.fixtures.filter(f => f.group_no === g).map(f => f.court))].sort((a, b) => a - b)
            return (
              <div key={g} className="rounded-3xl bg-surface-alt px-5 py-4">
                <p className="eyebrow text-secondary">Group {groupLetter(g)} · Court {courts.join(' & ')}</p>
                <ul className="mt-2 space-y-0.5">
                  {members.map(id => <li key={id} className="text-[15px] font-bold text-primary">{names.get(id)}</li>)}
                </ul>
              </div>
            )
          })}
        </div>
        <DrawSummary list={draw.fixtures} players={players} />
        <div className="mt-4 grid grid-cols-[auto_1fr] gap-2">
          <button className="btn-ghost min-h-[52px] px-5 text-sm font-bold" onClick={() => setSeed(s => s + 1)}>Shuffle</button>
          <button className="btn-primary" disabled={busy} onClick={save}>Save draw</button>
        </div>
      </>
    )
  }
  return <Section step={step} title="Groups">{body}</Section>
}

// Between the stages: games left, or who goes through and making the final.
function GroupStage({ event, players, fixtures, reload, fail }) {
  const groupFx = fixtures.filter(f => f.stage === 'group')
  const finalFx = fixtures.filter(f => f.stage === 'final' || f.stage === 'plate')
  const left = groupFx.filter(f => f.status !== 'completed').length
  const [busy, setBusy] = useState(false)

  async function undoFinal() {
    if (!window.confirm('Remove the final so you can change who goes through?')) return
    const { error } = await supabase.from('ladder_fixtures').delete().eq('event_id', event.id).in('stage', ['final', 'plate'])
    if (error) fail(error); else reload()
  }

  if (finalFx.length) {
    const finalLeft = finalFx.filter(f => f.status !== 'completed').length
    if (finalFx.some(f => f.status === 'completed')) {
      return finalLeft ? <p className="rounded-full border-[1.5px] border-dashed border-border-strong py-3.5 text-center text-sm font-bold text-muted">Final: {finalLeft} game{finalLeft > 1 ? 's' : ''} left to score</p> : null
    }
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-surface-alt px-5 py-4">
        <p className="text-sm font-bold text-primary">The final{finalFx.some(f => f.stage === 'plate') ? ' and plate are' : ' is'} drawn: {finalFx.length} games.</p>
        <button className="text-sm font-bold text-secondary underline underline-offset-4" onClick={undoFinal}>Change finalists</button>
      </div>
    )
  }
  if (left) {
    return <p className="rounded-full border-[1.5px] border-dashed border-border-strong py-3.5 text-center text-sm font-bold text-muted">Groups: {left} game{left > 1 ? 's' : ''} left before the final</p>
  }
  return <FinalPicker event={event} players={players} fixtures={fixtures} busy={busy} onMake={async (seeds, plateSeeds) => {
    setBusy(true)
    try {
      const afterRound = Math.max(...groupFx.map(f => f.round))
      const list = drawFinals(seeds, plateSeeds, { courts: event.courts, afterRound, seed: Date.now() % 100000 })
      const { error } = await supabase.from('ladder_fixtures').insert(list.map(f => ({ ...f, event_id: event.id })))
      if (error) throw error
      reload()
    } catch (e) { fail(e) }
    setBusy(false)
  }} />
}

function FinalPicker({ event, players, fixtures, busy, onMake }) {
  const tables = useMemo(() => groupTables(event.format, players, fixtures), [event.format, players, fixtures])
  const proposal = useMemo(() => proposeFinalists(tables, event.advance_count), [tables, event.advance_count])
  const [picked, setPicked] = useState(() => new Set(proposal.ids))
  // Seeding: group winners first, then runners-up, and so on.
  const order = []
  for (let k = 0; k < Math.max(...tables.map(t => t.rows.length)); k++) for (const t of tables) if (t.rows[k]) order.push(t.rows[k].id)
  const seeds = order.filter(id => picked.has(id))
  const toggle = (id) => { setPicked(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n }); setPlatePicked(null) }

  // Plate: the rest, on the courts the final leaves free.
  const nameOf = new Map(tables.flatMap(t => t.rows.map(r => [r.id, r.name])))
  const spare = event.courts - Math.min(event.courts, Math.floor(seeds.length / 4))
  const rest = order.filter(id => !picked.has(id))
  const canPlate = spare >= 1 && rest.length >= 4
  const [plateOn, setPlateOn] = useState(true)
  const [platePicked, setPlatePicked] = useState(null) // null: the next players, as many as the spare courts hold
  const plateSet = platePicked ?? new Set(rest.slice(0, spare * 4))
  const plateSeeds = canPlate && plateOn ? rest.filter(id => plateSet.has(id)) : []
  const togglePlate = (id) => setPlatePicked(() => { const n = new Set(plateSet); n.has(id) ? n.delete(id) : n.add(id); return n })
  const plateShort = canPlate && plateOn && plateSeeds.length < 4

  return (
    <section className="card">
      <h2 className="text-lg font-extrabold tracking-tight text-primary">Make the final</h2>
      <p className="mt-1 text-sm text-muted">The top {event.advance_count} of each group go through. Tap a name to swap someone in or out.</p>
      {proposal.tied.length > 0 && (
        <Notice kind="error" className="mt-3">
          {proposal.tied.map(g => `Group ${groupLetter(g)}`).join(' and ')}: the last place through is level with the next player. Check who goes through.
        </Notice>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {tables.map(t => (
          <div key={t.group}>
            <p className="eyebrow mb-2 text-secondary">Group {groupLetter(t.group)}</p>
            <ul className="space-y-1.5">
              {t.rows.map(r => (
                <li key={r.id}>
                  <button type="button" aria-pressed={picked.has(r.id)} onClick={() => toggle(r.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-full border-[1.5px] px-4 py-2 text-left text-sm font-bold ${picked.has(r.id) ? 'border-transparent bg-interactive text-inverse' : 'border-border text-primary'}`}>
                    <span className="truncate">{r.rank}. {r.name}</span>
                    <span className="shrink-0 tabular-nums opacity-80">{r.avg != null ? `${r.avg} a game` : FORMATS[event.format].rankBy === 'points' ? `${r.pf} pts` : `${r.won}–${r.lost}`}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {canPlate && (
        <div className="mt-6 border-t border-border pt-5">
          <Toggle checked={plateOn} onChange={setPlateOn} label="Plate final"
            hint={`Players who miss the final play their own on the spare court${spare > 1 ? 's' : ''} at the same time. Tap to change who plays.`} />
          {plateOn && (
            <div className="mt-3 flex flex-wrap gap-2">
              {rest.map(id => (
                <button key={id} type="button" aria-pressed={plateSet.has(id)} onClick={() => togglePlate(id)}
                  className={`min-h-[40px] rounded-full px-4 text-sm font-bold ${plateSet.has(id) ? 'bg-mint text-on-mint' : 'border-[1.5px] border-border text-primary'}`}>{nameOf.get(id)}</button>
              ))}
            </div>
          )}
        </div>
      )}
      <button className="btn-primary mt-5 w-full" disabled={busy || seeds.length < 4 || plateShort} onClick={() => onMake(seeds, plateSeeds)}>
        {seeds.length < 4 ? 'Pick at least 4 for the final' : plateShort ? 'Pick at least 4 for the plate' : `Make the final with ${seeds.length}${plateSeeds.length ? ` and plate with ${plateSeeds.length}` : ''}`}
      </button>
    </section>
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
