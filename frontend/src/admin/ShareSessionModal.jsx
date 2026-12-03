import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { buildSessionAnnouncement } from '../lib/sessionAnnouncement.js'

// Public site the registration link points at. Use the live domain even when
// the admin is opened from localhost, so shared links always work.
const SITE_URL = 'https://www.dinkovercoffee.com'

export default function ShareSessionModal({ sessionId, onClose, isNew = false }) {
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const [{ data: session, error: sErr }, { data: upiRows }] = await Promise.all([
        supabase.from('sessions').select('*, venues(name, address)').eq('id', sessionId).single(),
        supabase.from('session_upis').select('sort_order, upi_accounts(label, upi_id)').eq('session_id', sessionId).order('sort_order')
      ])
      if (cancelled) return
      if (sErr || !session) { setError(sErr?.message || 'Session not found'); setLoading(false); return }
      const upis = (upiRows || []).map(r => r.upi_accounts).filter(Boolean)
      setText(buildSessionAnnouncement(session, { venue: session.venues, upis, siteUrl: SITE_URL }))
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [sessionId])

  function openWhatsApp() {
    // No phone number: WhatsApp asks which chat/group to send it to.
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Copy failed — select the text and copy it manually.')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-5" onClick={onClose}>
      <div
        role="dialog" aria-modal="true" aria-labelledby="share-title"
        className="w-full sm:max-w-lg bg-surface rounded-t-3xl sm:rounded-3xl p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] space-y-3 max-h-[92vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="share-title" className="text-primary font-bold text-base">{isNew ? 'Session created — share it' : 'Share to WhatsApp'}</h2>
            <p className="text-2xs text-muted mt-0.5">Edit anything below, then open WhatsApp and pick your group.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="text-muted text-xl leading-none px-1">×</button>
        </div>

        {loading ? (
          <p className="text-sm text-muted py-10 text-center">Loading…</p>
        ) : error && !text ? (
          <p className="text-sm text-error py-6" role="alert">{error}</p>
        ) : (
          <>
            <textarea
              className="input font-mono text-xs leading-relaxed resize-none flex-1 min-h-[18rem]"
              value={text}
              onChange={e => setText(e.target.value)}
              aria-label="Announcement message"
            />
            {error && <p className="text-xs text-error" role="alert">{error}</p>}
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <button onClick={openWhatsApp} className="btn-primary !bg-[#25D366] !text-white">Open WhatsApp</button>
              <button onClick={copy} className="btn-ghost px-5">{copied ? 'Copied!' : 'Copy'}</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
