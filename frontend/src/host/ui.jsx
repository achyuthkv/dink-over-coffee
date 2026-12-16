import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import LaddersLogo from '../components/LaddersLogo.jsx'
import SiteLink from '../components/SiteLink.jsx'
import { playladderHome } from '../lib/site.js'

// Small building blocks for the host screens. Quiet, task-first styling
// (docs/design-principles.md): plain cards, one primary action per step.

export function HostShell({ children, onBack, onSignOut, wide = false }) {
  return (
    <div className="min-h-screen bg-bg">
      <header className="border-b border-border">
        <div className={`mx-auto flex items-center justify-between gap-3 px-5 py-3 ${wide ? 'max-w-3xl' : 'max-w-2xl'}`}>
          <div className="flex min-w-0 items-center gap-3">
            {onBack && (
              <button onClick={onBack} aria-label="Back" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[1.5px] border-border text-primary transition hover:bg-surface-alt">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
              </button>
            )}
            <SiteLink to={playladderHome()} className="flex min-w-0 items-center" aria-label="Playladder">
              <LaddersLogo />
            </SiteLink>
          </div>
          <nav aria-label="Playladder" className="flex shrink-0 items-center gap-5">
            <Link to="/clubs" className="py-3 text-sm font-bold text-primary hover:text-secondary">Clubs</Link>
            {onSignOut && <button onClick={onSignOut} className="min-h-[44px] text-sm font-bold text-muted underline underline-offset-4">Sign out</button>}
          </nav>
        </div>
      </header>
      <main className={`mx-auto px-5 pb-16 pt-8 ${wide ? 'max-w-3xl' : 'max-w-2xl'}`}>{children}</main>
    </div>
  )
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 ml-4 block text-xs font-bold uppercase tracking-[0.08em] text-muted">{label}</span>
      {children}
      {hint && <span className="ml-4 mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  )
}

// A whole-number field you can clear and retype. It saves as soon as what
// you've typed is in range, and on leaving the field puts back the nearest
// valid number (so deleting "1" to type "2" works).
export function NumberInput({ value, min, max, onCommit, className = 'input', ...rest }) {
  const [draft, setDraft] = useState(String(value ?? ''))
  useEffect(() => { setDraft(String(value ?? '')) }, [value])
  const clamp = (n) => Math.max(min, Math.min(max, Math.round(n)))
  return (
    <input type="text" inputMode="numeric" pattern="[0-9]*" className={className} value={draft} {...rest}
      onChange={e => {
        const t = e.target.value.replace(/[^0-9]/g, '')
        setDraft(t)
        const n = Number(t)
        if (t !== '' && n >= min && n <= max && n !== value) onCommit(n)
      }}
      onBlur={() => {
        const n = draft === '' ? value : clamp(Number(draft))
        setDraft(String(n))
        if (n !== value) onCommit(n)
      }}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
  )
}

// A short drop-down of whole numbers (courts), styled like the inputs.
export function NumberSelect({ value, min, max, onChange, suffix = '', className = '' }) {
  return (
    <span className={`relative block ${className}`}>
      <select className="input appearance-none pr-12" value={value} onChange={e => onChange(Number(e.target.value))}>
        {Array.from({ length: max - min + 1 }, (_, i) => min + i).map(n => <option key={n} value={n}>{n}{suffix}</option>)}
      </select>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute right-5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
    </span>
  )
}

export function Notice({ kind = 'info', children, className = '' }) {
  const cls = kind === 'error' ? 'bg-error/10 text-error' : kind === 'ok' ? 'bg-mint text-on-mint' : 'bg-surface-alt text-primary'
  return <div role={kind === 'error' ? 'alert' : 'status'} className={`rounded-3xl px-5 py-3 text-sm font-semibold ${cls} ${className}`}>{children}</div>
}

export function CopyButton({ text, label = 'Copy link', className = '' }) {
  const [done, setDone] = useState(false)
  async function copy() {
    try { await navigator.clipboard.writeText(text) } catch { window.prompt('Copy this link', text) }
    setDone(true); setTimeout(() => setDone(false), 1800)
  }
  return (
    <button type="button" onClick={copy} className={`btn-ghost min-h-[44px] px-4 text-sm font-bold ${className}`}>
      <span aria-live="polite">{done ? 'Copied' : label}</span>
    </button>
  )
}

export function Toggle({ checked, onChange, label, hint, disabled }) {
  return (
    <label className={`flex items-start justify-between gap-4 ${disabled ? 'opacity-50' : ''}`}>
      <span className="min-w-0">
        <span className="block text-[15px] font-bold text-primary">{label}</span>
        {hint && <span className="mt-0.5 block text-sm text-muted">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
      <span aria-hidden="true" className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-interactive' : 'bg-border-strong'} peer-focus-visible:ring-2 peer-focus-visible:ring-interactive peer-focus-visible:ring-offset-2`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-surface transition-all ${checked ? 'left-6' : 'left-1'}`} />
      </span>
    </label>
  )
}

export function Section({ title, step, children, right }) {
  return (
    <section className="card">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 text-lg font-extrabold tracking-tight text-primary">
          {step != null && <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-[1.5px] border-border-strong text-sm font-black">{step}</span>}
          {title}
        </h2>
        {right}
      </div>
      {children}
    </section>
  )
}
