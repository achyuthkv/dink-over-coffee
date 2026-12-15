import { useEffect, useState } from 'react'
import { supabase } from '../../supabase.js'
import { scoreError } from '../../lib/formats.js'

// The one score entry used everywhere: the organizer ladder screen, the
// host event screen and the public scoring link. A bottom sheet on phones
// (a dialog on wide screens) so the person on court gets big targets and
// the keyboard never covers the list.
//
//   format, pointsTotal, dupr  score rules (see formats.scoreError). With a
//                              points total (Americano), setting one side
//                              fills in the other.
//   save(fixture, a, b)        optional; defaults to updating the fixture
//                              directly (signed-in hosts and organizers).
//                              The public scoring link passes its RPC.
//   canClear                   show "Clear score" on a scored game.
export default function ScoreSheet({ fixture: f, names, onClose, onSaved, format = 'rotating', pointsTotal = null, dupr = false, save, canClear = true }) {
  const done = f.status === 'completed'
  const [a, setA] = useState(done ? f.score_a : 0)
  const [b, setB] = useState(done ? f.score_b : 0)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const n = (id) => names.get(id) || 'Player'
  const problem = scoreError(format, a, b, { pointsTotal, dupr })
  const total = format === 'americano' && pointsTotal ? pointsTotal : null

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  async function write(x, y, status) {
    setBusy(true); setErr(null)
    const { error } = save && status === 'completed'
      ? await save(f, x, y)
      : await supabase.from('ladder_fixtures').update({ score_a: x, score_b: y, status }).eq('id', f.id)
    setBusy(false)
    if (error) setErr(error.message); else (onSaved || onClose)()
  }
  const submit = () => { if (!problem) write(a, b, 'completed') }
  const clear = () => { if (window.confirm('Clear this score? The game goes back to not played.')) write(null, null, 'scheduled') }

  const clamp = (v) => Math.max(0, Math.min(total ?? 99, v))
  // With a points total, the other side is whatever's left.
  const setPair = (side) => (v) => {
    const x = clamp(v)
    if (side === 'a') { setA(x); if (total) setB(total - x) } else { setB(x); if (total) setA(total - x) }
  }
  // "Won": 11, or two clear of the other side once it's past 9 (win by 2).
  const winTo = (other) => Math.max(11, other + 2)

  const side = (label, p1, p2, value, set, other, id) => {
    const leading = value > other
    const who = p2 ? <>{n(p1)} <span className="font-normal opacity-70">&amp;</span> {n(p2)}</> : n(p1)
    return (
      <div className={`rounded-[22px] border-[1.5px] p-4 ${leading ? 'border-transparent bg-block on-block text-on-block' : 'border-border bg-bg'}`}>
        <div className="flex items-start justify-between gap-3">
          <p id={`${id}-l`} className={`min-h-[40px] min-w-0 text-base font-extrabold leading-snug ${leading ? '' : 'text-primary'}`}>
            <span className="sr-only">{label}: </span>{who}
          </p>
          {!total && Math.max(value, other) < 11 && <button type="button" onClick={() => set(winTo(other))}
            className={`min-h-[40px] shrink-0 rounded-full px-3 text-sm font-extrabold ${leading ? 'bg-lime text-on-lime' : 'border-[1.5px] border-border-strong text-primary'}`}>
            Won {winTo(other)}
          </button>}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <button type="button" aria-label={`${label} minus one`} disabled={value <= 0} onClick={() => set(value - 1)}
            className={`grid h-16 w-16 shrink-0 place-items-center rounded-full text-3xl font-black disabled:opacity-30 ${leading ? 'bg-white/15' : 'border-[1.5px] border-border-strong text-primary'}`}>−</button>
          <input aria-labelledby={`${id}-l`} inputMode="numeric" pattern="[0-9]*" autoComplete="off"
            value={value} onFocus={e => e.target.select()}
            onChange={e => set(Number(e.target.value.replace(/\D/g, '').slice(0, 2)) || 0)}
            className={`h-16 w-full min-w-0 bg-transparent text-center text-[3.5rem] font-black leading-none tabular-nums outline-none ${leading ? '' : 'text-primary'}`} />
          <button type="button" aria-label={`${label} plus one`} disabled={value >= (total ?? 99)} onClick={() => set(value + 1)}
            className={`grid h-16 w-16 shrink-0 place-items-center rounded-full text-3xl font-black disabled:opacity-30 ${leading ? 'bg-lime text-on-lime' : 'bg-interactive text-inverse'}`}>+</button>
        </div>
      </div>
    )
  }

  const hint = total
    ? `Points add up to ${total}: set one side, the other follows.`
    : 'Tap Won on the winners, then set the other score.'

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
        {side(f.a2 ? 'Team 1' : 'Player 1', f.a1, f.a2, a, setPair('a'), b, `${f.id}-a`)}
        <p className="my-2 text-center text-xs font-extrabold uppercase tracking-[0.2em] text-muted" aria-hidden="true">vs</p>
        {side(f.b2 ? 'Team 2' : 'Player 2', f.b1, f.b2, b, setPair('b'), a, `${f.id}-b`)}
        <p role={err ? 'alert' : undefined} className={`mt-3 min-h-[1.25rem] text-center text-sm font-semibold ${err ? 'text-error' : 'text-muted'}`}>
          {err || (a === 0 && b === 0 ? hint : problem || '')}
        </p>
        <button type="button" className="btn-primary mt-2 min-h-[56px] w-full text-lg" disabled={busy || !!problem} onClick={submit}>
          {busy ? 'Saving…' : problem ? 'Save score' : `Save ${a}–${b}`}
        </button>
        <div className="mt-3 flex items-center justify-center gap-6">
          <button type="button" className="min-h-[44px] text-sm font-bold text-muted underline underline-offset-4" onClick={onClose}>Cancel</button>
          {done && canClear && <button type="button" className="min-h-[44px] text-sm font-bold text-error underline underline-offset-4" disabled={busy} onClick={clear}>Clear score</button>}
        </div>
      </div>
    </div>
  )
}
