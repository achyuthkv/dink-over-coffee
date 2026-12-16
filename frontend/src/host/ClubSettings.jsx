import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { communityUrl } from '../lib/communities.js'
import { playladderOrigin } from '../lib/site.js'
import { whatsappUrl } from '../lib/share.js'
import { HostShell, Field, Notice, CopyButton, Section } from './ui.jsx'
import LockSetting from './LockSetting.jsx'

// Club settings: the club's details, and who runs it. Owners invite
// organisers by email, remove them and hand over ownership; organisers
// can see the list and leave. A club always keeps at least one owner
// (the database enforces it too).

const ROLE = { owner: 'Owner', host: 'Organiser' }

export default function ClubSettings({ community: c, userId, email, lock, isOrganizer, onBack, onSignOut, onChanged, onLeft }) {
  const [people, setPeople] = useState(null)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('community_organisers', { p_community: c.id })
    if (error) { setError(error.message); setPeople([]) } else setPeople(data || [])
  }, [c.id])
  useEffect(() => { load() }, [load])

  const me = people?.find(p => p.user_id === userId)
  const canManage = isOrganizer || me?.role === 'owner'

  return (
    <HostShell onBack={onBack} onSignOut={onSignOut}>
      <p className="eyebrow text-secondary">Club settings</p>
      <h1 className="heading-lg mt-1 truncate text-primary">{c.name}</h1>
      <div className="mt-6 space-y-5">
        <Details community={c} onSaved={onChanged} />
        <Section title="Organisers">
          <p className="-mt-2 mb-4 text-sm text-muted">
            Organisers sign in at {window.location.host}/host and can run every event for {c.name}.
            {canManage ? ' Owners also add and remove organisers.' : ' Only an owner can add or remove organisers.'}
          </p>
          {error && <Notice kind="error" className="mb-3">{error}</Notice>}
          {people === null
            ? <p className="text-sm text-muted">Loading…</p>
            : <People people={people} userId={userId} canManage={canManage} community={c} onChanged={load} onLeft={onLeft} />}
          {canManage && <Invite community={c} onInvited={load} />}
        </Section>
        {lock && <LockSetting email={email} on={lock.on} onChange={lock.set} />}
      </div>
    </HostShell>
  )
}

function Details({ community: c, onSaved }) {
  const [form, setForm] = useState({ name: c.name, city: c.city || '', about: c.about || '', dupr_club_id: c.dupr_club_id || '' })
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => { setSaved(false); setForm(f => ({ ...f, [k]: e.target.value })) }
  async function save(e) {
    e.preventDefault()
    setBusy(true); setError(null)
    const patch = { name: form.name.trim(), city: form.city.trim() || null, about: form.about.trim() || null, dupr_club_id: form.dupr_club_id.trim() || null }
    const { error } = await supabase.from('communities').update(patch).eq('id', c.id)
    setBusy(false)
    if (error) setError(error.message); else { setSaved(true); onSaved() }
  }
  return (
    <Section title="Club details">
      <form onSubmit={save} className="space-y-4">
        <Field label="Name"><input required maxLength={60} className="input" value={form.name} onChange={set('name')} /></Field>
        <Field label="City"><input maxLength={60} className="input" value={form.city} onChange={set('city')} /></Field>
        <Field label="About" hint="One or two lines for your public page"><textarea maxLength={400} rows={3} className="input" value={form.about} onChange={set('about')} /></Field>
        <Field label="DUPR club ID" hint="From your club's DUPR page link. Used in the DUPR upload file.">
          <input inputMode="numeric" className="input" value={form.dupr_club_id} onChange={e => { setSaved(false); setForm(f => ({ ...f, dupr_club_id: e.target.value.replace(/\D/g, '') })) }} />
        </Field>
        <Field label="Page link" hint="Write to us to change it, so links already shared keep working.">
          <input readOnly className="input text-muted" value={communityUrl(c.slug).replace(/^https?:\/\//, '')} />
        </Field>
        {error && <p role="alert" className="text-sm text-error">{error}</p>}
        <button disabled={busy} className="btn-primary w-full">{busy ? 'Saving…' : saved ? 'Saved' : 'Save details'}</button>
      </form>
    </Section>
  )
}

function People({ people, userId, canManage, community: c, onChanged, onLeft }) {
  const [confirm, setConfirm] = useState(null) // key of the row asking "sure?"
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)
  const owners = people.filter(p => !p.pending && p.role === 'owner').length

  async function run(key, call, after) {
    setBusy(key); setError(null)
    const { error } = await call()
    setBusy(null); setConfirm(null)
    if (error) setError(error.message); else (after || onChanged)()
  }

  return (
    <>
      {error && <Notice kind="error" className="mb-3">{error}</Notice>}
      <ul className="divide-y divide-border rounded-3xl border-[1.5px] border-border">
        {people.map(p => {
          const key = p.user_id || p.email
          const isMe = p.user_id === userId
          const lastOwner = p.role === 'owner' && owners === 1
          const asking = confirm === key
          return (
            <li key={key} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3">
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-bold text-primary">{p.email}{isMe && <span className="font-normal text-muted"> (you)</span>}</span>
                <span className="mt-0.5 flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.08em] ${p.pending ? 'border-[1.5px] border-border text-muted' : p.role === 'owner' ? 'bg-interactive text-inverse' : 'bg-mint text-on-mint'}`}>
                    {p.pending ? 'Invited' : ROLE[p.role]}
                  </span>
                  {p.pending && <span className="text-xs text-muted">Joins when they sign in with this email</span>}
                </span>
              </span>
              <span className="flex flex-wrap gap-2">
                {asking ? (
                  <>
                    <button type="button" disabled={busy === key} className="min-h-[40px] rounded-full bg-error px-4 text-sm font-bold text-white"
                      onClick={() => p.pending
                        ? run(key, () => supabase.rpc('cancel_community_invite', { p_community: c.id, p_email: p.email }))
                        : run(key, () => supabase.rpc('remove_community_organiser', { p_community: c.id, p_user: p.user_id }), isMe ? onLeft : null)}>
                      {p.pending ? 'Cancel invite' : isMe ? 'Leave club' : 'Remove'}
                    </button>
                    <button type="button" className="btn-ghost min-h-[40px] px-4 text-sm font-bold" onClick={() => setConfirm(null)}>Keep</button>
                  </>
                ) : (
                  <>
                    {canManage && !p.pending && !isMe && (
                      <button type="button" disabled={busy === key || (p.role === 'owner' && lastOwner)} className="btn-ghost min-h-[40px] px-4 text-sm font-bold disabled:opacity-50"
                        onClick={() => run(key, () => supabase.rpc('set_community_organiser_role', { p_community: c.id, p_user: p.user_id, p_role: p.role === 'owner' ? 'host' : 'owner' }))}>
                        {p.role === 'owner' ? 'Make organiser' : 'Make owner'}
                      </button>
                    )}
                    {((canManage && !isMe) || (isMe && !lastOwner)) && (
                      <button type="button" className="btn-ghost min-h-[40px] px-4 text-sm font-bold" onClick={() => setConfirm(key)}>
                        {p.pending ? 'Cancel' : isMe ? 'Leave' : 'Remove'}
                      </button>
                    )}
                  </>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {owners === 1 && people.some(p => p.user_id === userId && p.role === 'owner') && people.filter(p => !p.pending).length > 1 && (
        <p className="mt-2 text-xs text-muted">To leave, make someone else an owner first. A club always needs one.</p>
      )}
    </>
  )
}

function Invite({ community: c, onInvited }) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [sent, setSent] = useState(null) // email just invited

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError(null)
    const { error } = await supabase.rpc('invite_community_organiser', { p_community: c.id, p_email: email })
    setBusy(false)
    if (error) { setError(error.message); return }
    setSent(email.trim().toLowerCase()); setEmail(''); onInvited()
  }

  const message = sent && `You're invited to help run ${c.name} on Playladder by Dink Over Coffee. Open ${playladderOrigin()}/host and sign in, or create an account, with ${sent}. ${c.name} shows up once you're in.`

  return (
    <div className="mt-5">
      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <Field label="Add an organiser" hint="The email they'll sign in with">
            <input type="email" required autoComplete="off" className="input" value={email} onChange={e => { setEmail(e.target.value); setError(null) }} placeholder="name@example.com" />
          </Field>
        </div>
        <button disabled={busy || !email.trim()} className="btn-primary min-h-[52px] shrink-0 px-6 sm:mb-5">{busy ? 'Adding…' : 'Invite'}</button>
      </form>
      {error && <p role="alert" className="mt-2 text-sm text-error">{error}</p>}
      {sent && (
        <div className="mt-4 rounded-3xl bg-surface-alt p-4">
          <p className="text-sm font-bold text-primary">Invited {sent}. Let them know:</p>
          <p className="mt-1 text-sm text-muted">{message}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={whatsappUrl(message)} target="_blank" rel="noreferrer" className="btn-primary min-h-[44px] px-4 text-sm">Send on WhatsApp</a>
            <CopyButton text={message} label="Copy message" />
          </div>
        </div>
      )}
    </div>
  )
}
