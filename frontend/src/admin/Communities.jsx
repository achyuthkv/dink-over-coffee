import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { AdminShell } from './Ladders.jsx'

const LABEL = { pending: 'Waiting', approved: 'Live', suspended: 'Suspended' }

// Other groups who asked to run ladders here. Approve to make their
// /c/<slug> page public; suspend to hide it again.
export default function Communities({ onBack }) {
  const [list, setList] = useState(null)
  const [error, setError] = useState(null)

  async function load() {
    const { data, error } = await supabase.rpc('community_requests')
    if (error) setError(error.message); else setList(data || [])
  }
  useEffect(() => { load() }, [])

  async function setStatus(c, status) {
    if (status === 'suspended' && !window.confirm(`Suspend ${c.name}? Their public pages disappear until you approve them again.`)) return
    const { error } = await supabase.from('communities').update({ status }).eq('id', c.id)
    if (error) setError(error.message); else load()
  }

  return (
    <AdminShell title="Communities" onBack={onBack} top>
      <p className="-mt-3 mb-5 text-sm text-muted">Groups running ladders on the site. Hosts sign up at {window.location.host}/host.</p>
      {error && <p role="alert" className="mb-4 rounded-3xl bg-error/10 px-5 py-3 text-sm font-semibold text-error">{error}</p>}
      {list === null && !error && <p className="text-center text-sm text-muted">Loading…</p>}
      <div className="space-y-3">
        {list?.map(c => (
          <div key={c.id} className="card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[15px] font-extrabold text-primary">{c.name}</p>
                <p className="mt-0.5 text-sm text-muted">{[c.city, `/c/${c.slug}`, `${c.events} event${c.events === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</p>
                {c.owner_email && <p className="mt-0.5 text-sm text-muted"><a className="underline underline-offset-2" href={`mailto:${c.owner_email}`}>{c.owner_email}</a></p>}
                {c.about && <p className="mt-2 text-sm text-primary">{c.about}</p>}
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] ${c.slug === 'dink-over-coffee' ? 'border-[1.5px] border-border text-muted' : c.status === 'approved' ? 'bg-lime text-on-lime' : c.status === 'pending' ? 'bg-surface-alt text-primary' : 'bg-error/10 text-error'}`}>{c.slug === 'dink-over-coffee' ? 'Your community' : LABEL[c.status]}</span>
            </div>
            {c.slug !== 'dink-over-coffee' && (
              <div className="mt-4 flex flex-wrap gap-2">
                {c.status !== 'approved' && <button className="btn-primary min-h-[44px] px-5" onClick={() => setStatus(c, 'approved')}>Approve</button>}
                {c.status === 'approved' && <a className="btn-ghost min-h-[44px] px-4 text-sm font-bold" href={`/c/${c.slug}`} target="_blank" rel="noreferrer">Open page</a>}
                {c.status !== 'suspended' && <button className="min-h-[44px] px-2 text-sm font-bold text-error underline underline-offset-4" onClick={() => setStatus(c, 'suspended')}>Suspend</button>}
              </div>
            )}
          </div>
        ))}
      </div>
    </AdminShell>
  )
}
