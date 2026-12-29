import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabase.js'
import {
  EFFECTS, PALETTES, INTENSITIES, RUN_FOR, PAGES, PRESETS,
  presetFor, newCelebration, nextFixedWindow, status, pickActive
} from '../lib/celebrations.js'

// Holiday themes: festive effects and a floating wish on the public site.
// Every festival preset is listed; a row is saved the first time one is
// switched on or edited. Switching on with no dates shows it now until it's
// switched off; with dates it runs inside that window.

const FIELDS = ['key', 'name', 'enabled', 'starts_at', 'ends_at', 'effects', 'palette', 'intensity', 'run_for', 'pages', 'show_message', 'title', 'message', 'signoff']
const pickFields = (row) => Object.fromEntries(FIELDS.map(f => [f, row[f] ?? null]))

const fmt = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
// The year only when it isn't this one ("24 Dec 2027" seen on 29 Dec 2026).
const fmtDay = (iso) => {
  const d = new Date(iso)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) })
}

// <input type="datetime-local"> works in local time without a zone.
function toLocalInput(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null)

const STATUS_PILL = {
  live: 'bg-lime text-on-lime',
  scheduled: 'bg-mint text-on-mint',
  ended: 'bg-surface-alt text-muted',
  off: 'bg-surface-alt text-muted'
}

function statusLabel(row) {
  const s = status(row)
  if (s === 'live') return row?.ends_at ? `Live until ${fmt(row.ends_at)}` : 'Live'
  if (s === 'scheduled') return `Starts ${fmt(row.starts_at)}`
  if (s === 'ended') return `Ended ${fmtDay(row.ends_at)}`
  return 'Off'
}

export default function Celebrations({ onBack }) {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [editingKey, setEditingKey] = useState(null)
  const [busyKey, setBusyKey] = useState(null)
  const [error, setError] = useState(null)

  async function load() {
    const { data, error } = await supabase.from('site_celebrations').select('*').order('created_at')
    if (error) setLoadError(error.message)
    else { setRows(data || []); setLoadError(null) }
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const byKey = useMemo(() => Object.fromEntries(rows.map(r => [r.key, r])), [rows])
  const customs = rows.filter(r => !presetFor(r.key))
  const live = pickActive(rows)
  const alsoLive = rows.filter(r => status(r) === 'live' && r.key !== live?.key)

  async function upsert(row) {
    const { data, error } = await supabase.from('site_celebrations')
      .upsert(pickFields(row), { onConflict: 'key' }).select().single()
    if (error) throw error
    setRows(rs => rs.some(r => r.key === data.key) ? rs.map(r => (r.key === data.key ? data : r)) : [...rs, data])
    return data
  }

  async function toggle(key) {
    setError(null); setBusyKey(key)
    try {
      const current = byKey[key] || newCelebration(presetFor(key))
      const turningOn = !current.enabled
      const next = { ...current, enabled: turningOn }
      // Switching on a theme whose window is over would do nothing visible,
      // so clear the old dates and run it now.
      if (turningOn && status({ ...next }) === 'ended') { next.starts_at = null; next.ends_at = null }
      await upsert(next)
    } catch (e) {
      setError(e.message || 'Could not save')
    } finally {
      setBusyKey(null)
    }
  }

  async function remove(key) {
    setError(null); setBusyKey(key)
    const { error } = await supabase.from('site_celebrations').delete().eq('key', key)
    if (error) setError(error.message)
    else { setRows(rs => rs.filter(r => r.key !== key)); if (editingKey === key) setEditingKey(null) }
    setBusyKey(null)
  }

  function discard(key) {
    setRows(rs => rs.filter(r => r.key !== key))
    setEditingKey(null)
  }

  function addCustom() {
    const row = newCelebration(null)
    setRows(rs => [...rs, { ...row, unsaved: true }])
    setEditingKey(row.key)
  }

  const list = [
    ...PRESETS.map(p => ({ key: p.key, preset: p, row: byKey[p.key] || null })),
    ...customs.map(r => ({ key: r.key, preset: null, row: r }))
  ]

  return (
    <div className="min-h-screen bg-pattern">
      <div className="mx-auto max-w-xl px-5 pb-10 pt-[calc(env(safe-area-inset-top)+1.5rem)] lg:max-w-3xl lg:px-10 lg:pt-10">
        <div className="mb-2 flex items-center gap-3">
          <button onClick={onBack} aria-label="Back" className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted transition active:bg-surface lg:hidden">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6" /></svg>
          </button>
          <h1 className="text-lg font-bold text-primary lg:text-2xl">Holiday themes</h1>
        </div>
        <p className="mb-5 text-sm text-secondary">
          Festive effects and a floating wish on the public site. Switch one on and it shows straight away, or set dates so it starts and stops by itself. Booking, scoring and payment pages stay calm unless you add them.
        </p>

        {loading && <p className="py-8 text-center text-sm text-muted">Loading…</p>}

        {!loading && loadError && (
          <div className="card-compact px-4 py-3 text-sm text-primary">
            <p className="font-semibold">Holiday themes aren't set up in the database yet.</p>
            <p className="mt-1 text-secondary">Run <code>supabase/migrations/0026_site_celebrations.sql</code> in the Supabase SQL editor, then reload. ({loadError})</p>
          </div>
        )}

        {!loading && !loadError && (
          <>
            <section aria-label="Showing now" className="card mb-5">
              <p className="eyebrow text-muted">Showing now</p>
              {live ? (
                <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-base font-bold text-primary">{live.name}</p>
                    <p className="text-xs text-secondary">{statusLabel(live)} · on {(live.pages || []).map(id => PAGES.find(p => p.id === id)?.label || id).join(', ') || 'no pages'}</p>
                  </div>
                  <div className="flex gap-2">
                    <a href={`/?celebration=${encodeURIComponent(live.key)}`} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-[40px] px-4 text-xs">Preview</a>
                    <button type="button" onClick={() => toggle(live.key)} disabled={busyKey === live.key} className="btn-ghost min-h-[40px] px-4 text-xs">Turn off</button>
                  </div>
                </div>
              ) : (
                <p className="mt-1 text-sm text-secondary">Nothing. The site looks as usual.</p>
              )}
              {alsoLive.length > 0 && (
                <p className="mt-2 text-xs text-secondary">
                  Also switched on for now: {alsoLive.map(r => r.name).join(', ')}. Only one shows at a time, the one that started most recently.
                </p>
              )}
            </section>

            {error && <p role="alert" className="mb-3 text-sm text-error">{error}</p>}

            <ul className="space-y-2">
              {list.map(({ key, preset, row }) => (
                <li key={key} className="card-compact px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-primary">{row?.name || preset?.name}</p>
                      <p className="text-2xs text-muted">
                        {preset ? preset.when : 'Custom'}
                        <span className={`ml-2 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_PILL[status(row)]}`}>{statusLabel(row)}</span>
                      </p>
                    </div>
                    <button type="button" onClick={() => setEditingKey(editingKey === key ? null : key)} aria-expanded={editingKey === key}
                      className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-primary transition active:bg-bg">
                      {editingKey === key ? 'Close' : 'Edit'}
                    </button>
                    <Switch on={!!row?.enabled} busy={busyKey === key || row?.unsaved} label={`Show ${row?.name || preset?.name}`} onChange={() => toggle(key)} />
                  </div>
                  {editingKey === key && (
                    <Editor
                      initial={row || newCelebration(preset)}
                      preset={preset}
                      saved={!!row && !row.unsaved}
                      onSave={async (next) => { const data = await upsert(next); setEditingKey(null); return data }}
                      onRemove={() => (row?.unsaved ? discard(key) : remove(key))}
                    />
                  )}
                </li>
              ))}
            </ul>

            <button type="button" onClick={addCustom} className="btn-ghost mt-4 w-full">Add a custom celebration</button>
            <p className="mt-3 text-xs text-muted">
              Dates for lunar festivals (Holi, Eid, Deepavali and others) change every year, so set them each time. Visitors who've turned on reduced motion on their device see the garlands, diyas and wish, without the moving effects.
            </p>
          </>
        )}
      </div>
    </div>
  )
}

function Switch({ on, busy, label, onChange }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={busy} onClick={onChange}
      className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50 ${on ? 'bg-interactive' : 'bg-border-strong/30'}`}>
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-surface shadow transition-all ${on ? 'left-6' : 'left-1'}`} />
    </button>
  )
}

function Chip({ on, onClick, children }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`rounded-full border-[1.5px] px-3 py-1.5 text-xs font-semibold transition ${on ? 'border-interactive bg-interactive text-inverse' : 'border-border text-primary hover:bg-surface-alt'}`}>
      {children}
    </button>
  )
}

const label = 'mb-1.5 block text-xs font-bold uppercase tracking-[0.08em] text-muted'

function Editor({ initial, preset, saved, onSave, onRemove }) {
  const [form, setForm] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const set = (patch) => setForm(f => ({ ...f, ...patch }))
  const toggleIn = (field, id) => set({ [field]: form[field].includes(id) ? form[field].filter(x => x !== id) : [...form[field], id] })
  const fixedWindow = preset?.fixed ? nextFixedWindow(preset.fixed) : null

  async function save(e) {
    e.preventDefault()
    setError(null)
    if (!form.name?.trim()) return setError('Give it a name.')
    if (form.effects.length === 0 && !(form.show_message && (form.title || form.message))) return setError('Pick at least one effect, or add a message.')
    if (form.starts_at && form.ends_at && new Date(form.ends_at) <= new Date(form.starts_at)) return setError('The end has to be after the start.')
    setSaving(true)
    try {
      await onSave({ ...form, name: form.name.trim(), title: form.title?.trim() || null, message: form.message?.trim() || null, signoff: form.signoff?.trim() || null })
    } catch (err) {
      setError(err.message || 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="mt-4 space-y-5 border-t border-border pt-4">
      {!preset && (
        <div>
          <label className={label} htmlFor={`name-${form.key}`}>Name (for you)</label>
          <input id={`name-${form.key}`} className="input" value={form.name} onChange={e => set({ name: e.target.value })} placeholder="e.g. Club anniversary" />
        </div>
      )}

      <fieldset>
        <legend className={label}>Effects</legend>
        <div className="flex flex-wrap gap-2">
          {EFFECTS.map(e => <Chip key={e.id} on={form.effects.includes(e.id)} onClick={() => toggleIn('effects', e.id)}>{e.label}</Chip>)}
        </div>
      </fieldset>

      <fieldset>
        <legend className={label}>Colours</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(PALETTES).map(([id, p]) => (
            <Chip key={id} on={form.palette === id} onClick={() => set({ palette: id })}>
              <span className="mr-1.5 inline-flex -space-x-1 align-middle" aria-hidden="true">
                {p.colors.slice(0, 4).map(c => <span key={c} className="h-3 w-3 rounded-full border border-black/10" style={{ background: c }} />)}
              </span>
              {p.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <fieldset>
          <legend className={label}>How much</legend>
          <div className="flex flex-wrap gap-2">
            {INTENSITIES.map(i => <Chip key={i.id} on={form.intensity === i.id} onClick={() => set({ intensity: i.id })}>{i.label}</Chip>)}
          </div>
        </fieldset>
        <div>
          <label className={label} htmlFor={`run-${form.key}`}>Moving effects play</label>
          <select id={`run-${form.key}`} className="input" value={form.run_for} onChange={e => set({ run_for: Number(e.target.value) })}>
            {RUN_FOR.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
      </div>

      <fieldset>
        <legend className={label}>Pages</legend>
        <div className="flex flex-wrap gap-2">
          {PAGES.map(p => <Chip key={p.id} on={form.pages.includes(p.id)} onClick={() => toggleIn('pages', p.id)}>{p.label}</Chip>)}
        </div>
        {form.pages.includes('events') && <p className="mt-1.5 text-xs text-secondary">The booking page is where people fill in forms and pay; keep effects gentle there.</p>}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className={label}>Floating wish</legend>
        <label className="flex items-center gap-2 text-sm text-primary">
          <input type="checkbox" checked={form.show_message} onChange={e => set({ show_message: e.target.checked })} className="h-4 w-4 accent-[rgb(var(--color-interactive))]" />
          Show a wish card on the site
        </label>
        {form.show_message && (
          <>
            <input className="input" value={form.title || ''} onChange={e => set({ title: e.target.value })} placeholder="Heading, e.g. Happy Deepavali!" aria-label="Wish heading" maxLength={60} />
            <textarea className="input min-h-[96px]" value={form.message || ''} onChange={e => set({ message: e.target.value })} placeholder="Your wish to the community" aria-label="Wish message" maxLength={240} />
            <input className="input" value={form.signoff || ''} onChange={e => set({ signoff: e.target.value })} placeholder="Signed, e.g. Team Dink Over Coffee" aria-label="Signed by" maxLength={40} />
            <p className="text-xs text-muted">Visitors can close it; it comes back for them if you change the theme.</p>
          </>
        )}
      </fieldset>

      <fieldset>
        <legend className={label}>When (optional)</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-secondary" htmlFor={`from-${form.key}`}>Starts</label>
            <input id={`from-${form.key}`} type="datetime-local" className="input" value={toLocalInput(form.starts_at)} onChange={e => set({ starts_at: fromLocalInput(e.target.value) })} />
          </div>
          <div>
            <label className="mb-1 block text-xs text-secondary" htmlFor={`to-${form.key}`}>Ends</label>
            <input id={`to-${form.key}`} type="datetime-local" className="input" value={toLocalInput(form.ends_at)} onChange={e => set({ ends_at: fromLocalInput(e.target.value) })} />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          {fixedWindow && (
            <button type="button" onClick={() => set(fixedWindow)} className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-primary transition active:bg-bg">
              Use {fmtDay(fixedWindow.starts_at)} – {fmtDay(fixedWindow.ends_at)}
            </button>
          )}
          {(form.starts_at || form.ends_at) && (
            <button type="button" onClick={() => set({ starts_at: null, ends_at: null })} className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted transition active:bg-bg">Clear dates</button>
          )}
        </div>
        <p className="mt-1.5 text-xs text-muted">
          {preset && !preset.fixed ? `${preset.name} moves every year (${preset.when}); check this year's date. ` : ''}
          With no dates, it shows whenever it's switched on.
        </p>
      </fieldset>

      <label className="flex items-center gap-2 text-sm text-primary">
        <input type="checkbox" checked={form.enabled} onChange={e => set({ enabled: e.target.checked })} className="h-4 w-4 accent-[rgb(var(--color-interactive))]" />
        Switched on
      </label>

      {error && <p role="alert" className="text-sm text-error">{error}</p>}

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={saving} className="btn-primary min-h-[44px] px-5 text-xs">{saving ? 'Saving…' : 'Save'}</button>
        {saved && (
          <a href={`/?celebration=${encodeURIComponent(form.key)}`} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-[44px] px-4 text-xs">
            Preview saved version
          </a>
        )}
        {(saved || !preset) && (
          <button type="button" onClick={() => (confirmRemove ? onRemove() : setConfirmRemove(true))} onBlur={() => setConfirmRemove(false)}
            className="ml-auto rounded-full px-3 py-2 text-xs font-semibold text-tertiary transition hover:bg-error-subtle">
            {confirmRemove ? 'Tap again to confirm' : preset ? 'Reset to default' : 'Delete'}
          </button>
        )}
      </div>
    </form>
  )
}
