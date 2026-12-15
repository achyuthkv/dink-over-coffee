import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { DOC_COMMUNITY } from '../lib/communities.js'
import { supabase } from '../supabase.js'
import { rosterFromEntries } from '../lib/ladder.js'
import { fmtEventDate } from '../components/ladder/parts.jsx'
import LadderDetail from './LadderDetail.jsx'

export const STATUS = {
  draft: { label: 'Draft', hint: 'Only you', cls: 'border-[1.5px] border-border text-muted' },
  live: { label: 'Live', hint: 'On Live page', cls: 'bg-lime text-on-lime' },
  completed: { label: 'Final', hint: 'Scores locked', cls: 'bg-interactive text-inverse' }
}

// `top`: a section reached from the side navigation, so wide screens need no back button.
export function AdminShell({ title, onBack, children, wide = false, top = false }) {
  return (
    <div className="min-h-screen bg-bg">
      <div className={`mx-auto px-5 pb-16 pt-[calc(env(safe-area-inset-top)+1.5rem)] lg:px-10 lg:pt-10 ${wide ? 'max-w-3xl lg:max-w-5xl' : 'max-w-xl lg:max-w-4xl'}`}>
        <div className="mb-6 flex items-center gap-3">
          <button onClick={onBack} aria-label="Back" className={`${top ? 'lg:hidden ' : ''}grid h-11 w-11 shrink-0 place-items-center rounded-full border-[1.5px] border-border text-primary transition hover:bg-surface-alt`}>
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
          </button>
          <h1 className="heading-md min-w-0 truncate text-primary">{title}</h1>
        </div>
        {children}
      </div>
    </div>
  )
}

// Pull a session's confirmed entries (and partners) into a ladder's roster,
// skipping anyone already on it. Returns how many were added.
export async function importEntries(event, existing) {
  const { data, error } = await supabase
    .from('players')
    .select('id, name, partner_name, status')
    .eq('session_id', event.session_id)
    .order('created_at')
  if (error) throw error
  const have = new Set(existing.map(p => p.name.trim().toLowerCase()))
  const haveSrc = new Set(existing.filter(p => p.source_player_id).map(p => `${p.source_player_id}|${p.is_partner}`))
  const fresh = rosterFromEntries(data).filter(r => !have.has(r.name.toLowerCase()) && !haveSrc.has(`${r.source_player_id}|${r.is_partner}`))
  if (!fresh.length) return 0
  const start = existing.reduce((m, p) => Math.max(m, p.sort_order), 0) + 1
  const { error: insErr } = await supabase.from('ladder_players').insert(fresh.map((r, i) => ({ ...r, event_id: event.id, sort_order: start + i })))
  if (insErr) throw insErr
  return fresh.length
}

export default function Ladders({ onBack }) {
  const [events, setEvents] = useState(null)
  // /admin/ladders/<id> is one ladder, /admin/ladders/new the new-ladder form.
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const sub = pathname.split('/')[3] || null
  const creating = sub === 'new'
  const selected = sub && !creating ? sub : null
  const setSelected = (id) => (id ? navigate(`/admin/ladders/${id}`, { state: { inApp: true } }) : navigate('/admin/ladders'))
  const setCreating = (on) => (on ? navigate('/admin/ladders/new', { state: { inApp: true } }) : navigate('/admin/ladders'))

  async function load() {
    const { data } = await supabase.from('ladder_events').select('*, ladder_players(count), communities!inner(slug)').eq('communities.slug', DOC_COMMUNITY).order('event_date', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false })
    setEvents(data || [])
  }
  useEffect(() => { if (!sub) load() }, [sub])

  if (selected) return <LadderDetail key={selected} eventId={selected} onBack={() => { setSelected(null); load() }} />
  if (creating) return <NewLadder onBack={() => setCreating(false)} onCreated={(id) => navigate(`/admin/ladders/${id}`, { replace: true })} />

  return (
    <AdminShell title="DUPR Ladder" onBack={onBack} top>
      <p className="hand -mt-3 mb-4 -rotate-1 text-[1.7rem] text-coffee">rotating partners, live scores</p>
      <button onClick={() => setCreating(true)} className="btn-primary w-full">+ New ladder from a session</button>

      <div className="mt-6 space-y-3">
        {events === null && <p className="text-center text-sm text-muted">Loading…</p>}
        {events?.length === 0 && (
          <p className="card text-center text-[15px] text-muted">No ladders yet. Make one from a DUPR session — its entries become the roster.</p>
        )}
        {events?.map(e => (
          <button key={e.id} onClick={() => setSelected(e.id)} className="card flex w-full items-center justify-between gap-3 text-left transition hover:border-border-strong">
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold text-primary">{e.name}</span>
              <span className="mt-0.5 block truncate text-sm text-muted">
                {[fmtEventDate(e.event_date), e.venue, `${e.ladder_players?.[0]?.count ?? 0} players`].filter(Boolean).join(' · ')}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              {e.fixtures_locked && <span aria-label="Fixtures locked" title="Fixtures locked">🔒</span>}
              <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] ${STATUS[e.status].cls}`}>{STATUS[e.status].label}</span>
            </span>
          </button>
        ))}
      </div>
    </AdminShell>
  )
}

function NewLadder({ onBack, onCreated }) {
  const [sessions, setSessions] = useState(null)
  const [sessionId, setSessionId] = useState('')
  const [name, setName] = useState('')
  const [courts, setCourts] = useState(2)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    const from = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)
    supabase.from('sessions').select('id, date, time, title, venue, event_type').gte('date', from).order('date', { ascending: false }).limit(60)
      .then(({ data }) => {
        const list = data || []
        // DUPR sessions first.
        list.sort((a, b) => (String(b.event_type).startsWith('dupr') - String(a.event_type).startsWith('dupr')) || b.date.localeCompare(a.date))
        setSessions(list)
      })
  }, [])

  const session = sessions?.find(s => s.id === sessionId)

  function pick(id) {
    setSessionId(id)
    const s = sessions.find(x => x.id === id)
    if (s && !name.trim()) setName(s.title || 'King of the Court')
  }

  async function create() {
    setSaving(true); setError(null)
    try {
      const { data: ev, error: err } = await supabase.from('ladder_events')
        .insert({ session_id: session.id, name: name.trim(), courts, event_date: session.date, venue: session.venue })
        .select('*').single()
      if (err) throw err
      await importEntries(ev, [])
      onCreated(ev.id)
    } catch (e) {
      setError(e.message || 'Couldn’t create the ladder.')
      setSaving(false)
    }
  }

  return (
    <AdminShell title="New ladder" onBack={onBack}>
      <div className="card space-y-5">
        <div>
          <label htmlFor="ladder-session" className="mb-1.5 ml-4 block text-xs font-bold uppercase tracking-[0.08em] text-muted">Session</label>
          <select id="ladder-session" className="input" value={sessionId} onChange={e => pick(e.target.value)} disabled={!sessions}>
            <option value="">{sessions ? 'Choose a session…' : 'Loading sessions…'}</option>
            {sessions?.map(s => (
              <option key={s.id} value={s.id}>
                {fmtEventDate(s.date)} · {s.time} · {s.title || s.venue}{String(s.event_type).startsWith('dupr') ? ' (DUPR)' : ''}
              </option>
            ))}
          </select>
          <p className="ml-4 mt-1.5 text-xs text-muted">Its confirmed entries and their partners become the roster. You can add or remove people after.</p>
        </div>
        <div>
          <label htmlFor="ladder-name" className="mb-1.5 ml-4 block text-xs font-bold uppercase tracking-[0.08em] text-muted">Name on the Live page</label>
          <input id="ladder-name" className="input" value={name} onChange={e => setName(e.target.value)} placeholder="King of the Court" />
        </div>
        <div>
          <p className="mb-1.5 ml-4 text-xs font-bold uppercase tracking-[0.08em] text-muted" id="courts-label">Courts</p>
          <div className="flex gap-2" role="group" aria-labelledby="courts-label">
            {[1, 2, 3, 4].map(c => (
              <button key={c} type="button" aria-pressed={courts === c} onClick={() => setCourts(c)}
                className={`min-h-[48px] flex-1 rounded-full border-[1.5px] text-base font-extrabold transition ${courts === c ? 'border-transparent bg-interactive text-inverse' : 'border-border text-primary hover:border-border-strong'}`}>
                {c}
              </button>
            ))}
          </div>
        </div>
        {error && <p className="text-sm font-semibold text-error">{error}</p>}
        <button className="btn-primary w-full" disabled={!session || !name.trim() || saving} onClick={create}>
          {saving ? 'Creating…' : 'Create ladder'}
        </button>
      </div>
    </AdminShell>
  )
}
