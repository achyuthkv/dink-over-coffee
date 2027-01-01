import { useEffect, useState } from 'react'
import { supabase } from '../supabase.js'
import { playladderRoster } from '../lib/rosterExport.js'

export default function PlayerList({ session, onBack }) {
  const [players, setPlayers] = useState([])
  const [loading, setLoading] = useState(true)
  const [shareModal, setShareModal] = useState(false)
  const [shareText, setShareText] = useState('')
  const [removePlayer, setRemovePlayer] = useState(null)
  const [justPromoted, setJustPromoted] = useState(null)
  const [promoteError, setPromoteError] = useState(null)
  const [expandedId, setExpandedId] = useState(null)
  const [copied, setCopied] = useState(false)
  const [emailModal, setEmailModal] = useState(false)
  const [emailBody, setEmailBody] = useState('')
  const [emailSending, setEmailSending] = useState(false)
  const [emailResult, setEmailResult] = useState(null)

  async function loadPlayers() {
    setLoading(true)
    const { data } = await supabase
      .from('players')
      .select('*')
      .eq('session_id', session.id)
      .order('created_at')
    setPlayers(data || [])
    setLoading(false)
  }

  useEffect(() => { loadPlayers() }, [session.id])

  async function togglePaid(player) {
    const newVal = !player.paid
    setPlayers(ps => ps.map(p => p.id === player.id ? { ...p, paid: newVal } : p))
    await supabase.from('players').update({ paid: newVal }).eq('id', player.id)
  }

  function sessionLine() {
    const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
    const dt = new Date(session.date + 'T00:00:00')
    const dateStr = `${days[dt.getDay()]} ${dt.getDate()} ${months[dt.getMonth()]}`
    return `*${session.title || 'Dink Over Coffee'}*\n${dateStr} | ${session.time}\n${session.venue}`
  }

  function whatsAppUrl(player, text) {
    const phone = player.phone?.replace(/\D/g, '')
    if (!phone) return null
    const fullPhone = phone.length === 10 ? `91${phone}` : phone
    return `https://wa.me/${fullPhone}?text=${encodeURIComponent(text)}`
  }

  const firstName = (player) => player.name.split(/\s+/)[0]

  // The "you're in" message, offered after a promotion -- sent only if the
  // organizer taps it, never automatically.
  function messagePromoted(player) {
    const url = whatsAppUrl(player, `Hey ${firstName(player)}! 🎉\n\nGreat news — a slot opened up and you've been promoted from the waitlist!\n\n${sessionLine()}\n\nSee you on court! 🏓`)
    if (url) window.open(url, '_blank')
  }

  // A neutral opener with the session details, for anything else.
  function messagePlayer(player) {
    const url = whatsAppUrl(player, `Hey ${firstName(player)}! 👋\n\n${sessionLine()}\n\n`)
    if (url) window.open(url, '_blank')
  }

  async function promote(player) {
    const { error } = await supabase.from('players').update({ status: 'confirmed' }).eq('id', player.id)
    if (error) { setPromoteError(`Couldn't promote ${player.name}: ${error.message}`); return }
    setPromoteError(null)
    setJustPromoted(player)
    loadPlayers()
  }

  function remove(player) {
    setRemovePlayer(player)
  }

  async function confirmRemove() {
    if (!removePlayer) return
    await supabase.from('players').update({ status: 'withdrew' }).eq('id', removePlayer.id)
    setRemovePlayer(null)
    setExpandedId(null)
    loadPlayers()
  }

  const confirmed = players.filter(p => p.status === 'confirmed')
  const waitlisted = players.filter(p => p.status === 'waitlisted')
  const withdrew = players.filter(p => p.status === 'withdrew')
  const paidCount = confirmed.filter(p => p.paid).length
  const totalSlots = Number(session.max_slots || 0)
  const remaining = Math.max(0, totalSlots - confirmed.length)

  const skillOrder = ['Beginner', 'Intermediate', 'Advanced']
  const groupBySkill = (list) => {
    const groups = {}
    list.forEach(p => {
      const skill = p.skill || 'Other'
      if (!groups[skill]) groups[skill] = []
      groups[skill].push(p)
    })
    return skillOrder.filter(s => groups[s]).map(s => ({ skill: s, players: groups[s] }))
      .concat(Object.keys(groups).filter(s => !skillOrder.includes(s)).map(s => ({ skill: s, players: groups[s] })))
  }

  const confirmedGroups = groupBySkill(confirmed)
  const waitlistedGroups = groupBySkill(waitlisted)

  function buildShareText() {
    const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
    const dt = new Date(session.date + 'T00:00:00')
    const dateStr = `${days[dt.getDay()]} ${dt.getDate()} ${months[dt.getMonth()]}`

    let text = `*${session.title || 'Dink Over Coffee'}*\n${dateStr} | ${session.time}\n${session.venue}\n\n`
    const nameOf = (p) => p.partner_name ? `${p.name} & ${p.partner_name}` : p.name
    let num = 1
    confirmedGroups.forEach(g => {
      text += `*${g.skill} (${g.players.length}):*\n`
      g.players.forEach(p => {
        text += `${num}. ${nameOf(p)}\n`
        num++
      })
      text += '\n'
    })
    if (waitlisted.length > 0) {
      text += `*Waitlist (${waitlisted.length}):*\n`
      waitlisted.forEach((p, i) => {
        text += `${i + 1}. ${nameOf(p)} (${p.skill})\n`
      })
      text += '\n'
    }

    const hasSplit = session.beginner_slots != null && Number(session.beginner_slots) > 0
    if (hasSplit) {
      const bSlots = Number(session.beginner_slots)
      const oSlots = Number(session.max_slots) - bSlots
      const bTaken = confirmed.filter(p => p.skill === 'Beginner').length
      const oTaken = confirmed.filter(p => p.skill !== 'Beginner').length
      const bLeft = Math.max(0, bSlots - bTaken)
      const oLeft = Math.max(0, oSlots - oTaken)
      const parts = []
      if (bLeft > 0) parts.push(`${bLeft} Beginner`)
      if (oLeft > 0) parts.push(`${oLeft} Intermediate+`)
      if (parts.length > 0) text += `_${parts.join(' | ')} slot${(bLeft + oLeft) > 1 ? 's' : ''} left - grab them soon!_`
    } else {
      const totalLeft = Math.max(0, Number(session.max_slots) - confirmed.length)
      if (totalLeft > 0) text += `_${totalLeft} slot${totalLeft > 1 ? 's' : ''} left - grab them soon!_`
    }

    return text
  }

  function openShareModal() {
    setShareText(buildShareText())
    setShareModal(true)
  }

  function sendShare() {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank')
    setShareModal(false)
  }

  async function sendEmail() {
    if (!emailBody.trim()) return
    setEmailSending(true)
    setEmailResult(null)
    try {
      const res = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: session.id, body: emailBody.trim() })
      })
      const data = await res.json()
      if (data.ok) {
        setEmailResult(`Email sent to ${data.sent} player${data.sent > 1 ? 's' : ''}`)
        setTimeout(() => { setEmailModal(false); setEmailBody(''); setEmailResult(null) }, 2000)
      } else {
        setEmailResult(data.error || 'Failed to send')
      }
    } catch (e) {
      setEmailResult(e.message || 'Failed to send')
    } finally {
      setEmailSending(false)
    }
  }

  // Names and DUPR IDs, ready to paste into PlayLadder's "Add players" box.
  async function copyForPlayLadder() {
    const text = playladderRoster(players)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      window.prompt('Copy these for PlayLadder:', text)
    }
  }

  function toggleExpand(id) {
    setExpandedId(prev => prev === id ? null : id)
  }

  const skillDot = (skill) => skill === 'Beginner' ? 'bg-skill-beginner' : skill === 'Advanced' ? 'bg-skill-advanced' : 'bg-skill-intermediate'

  const showDupr = session.event_type === 'dupr' || session.event_type === 'dupr_doubles' || session.event_type === 'dupr_teams'

  function PlayerLine({ name, duprId, phone }) {
    return (
      <div className="flex items-baseline gap-2 min-w-0">
        <span className="text-sm text-primary font-medium truncate">{name}</span>
        {showDupr && duprId && <span className="text-2xs text-muted font-mono shrink-0">{duprId}</span>}
        {phone && <span className="text-2xs text-muted shrink-0">{phone}</span>}
      </div>
    )
  }

  function PlayerIdentity({ p }) {
    if (p.partner_name) {
      return (
        <div className="flex-1 min-w-0 flex items-stretch gap-3">
          <span className="w-0.5 rounded-full bg-secondary/40 shrink-0" aria-hidden="true" />
          <div className="flex-1 min-w-0 flex flex-col gap-1">
            <PlayerLine name={p.name} duprId={p.dupr_id} phone={p.phone} />
            <PlayerLine name={p.partner_name} duprId={p.partner_dupr_id} phone={p.partner_phone} />
          </div>
        </div>
      )
    }
    return (
      <div className="flex-1 min-w-0">
        <PlayerLine name={p.name} duprId={p.dupr_id} phone={p.phone} />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-pattern">
      <div className="max-w-xl lg:max-w-4xl mx-auto px-5 pb-6 pt-[calc(env(safe-area-inset-top)+1.5rem)] lg:px-10 lg:pt-10">

        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <button onClick={onBack} className="w-9 h-9 flex items-center justify-center rounded-full border border-border text-muted active:bg-surface transition">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <div className="flex-1 min-w-0">
            <div className="text-primary font-bold text-base truncate">{session.title || session.venue}</div>
            <div className="text-muted text-xs">{session.date} · {session.time}</div>
          </div>
          <button onClick={() => setEmailModal(true)} className="w-9 h-9 flex items-center justify-center rounded-full border border-border text-secondary active:bg-surface transition" title="Email players">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22,7 12,13 2,7"/></svg>
          </button>
          <button onClick={openShareModal} className="w-9 h-9 flex items-center justify-center rounded-full border border-border text-secondary active:bg-surface transition">
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          </button>
        </div>

        {/* Stats */}
        <div className="flex gap-2 mb-6">
          <div className="flex-1 card-compact px-3 py-2.5 text-center">
            <div className="text-lg font-bold text-primary">{confirmed.length}<span className="text-muted font-normal text-sm">/{totalSlots}</span></div>
            <div className="text-3xs text-muted uppercase tracking-wide mt-0.5">Registered</div>
          </div>
          <div className="flex-1 card-compact px-3 py-2.5 text-center">
            <div className="text-lg font-bold text-success">{paidCount}<span className="text-muted font-normal text-sm">/{confirmed.length}</span></div>
            <div className="text-3xs text-muted uppercase tracking-wide mt-0.5">Paid</div>
          </div>
          <div className="flex-1 card-compact px-3 py-2.5 text-center">
            <div className="text-lg font-bold text-tertiary">{remaining}</div>
            <div className="text-3xs text-muted uppercase tracking-wide mt-0.5">Remaining</div>
          </div>
        </div>

        {confirmed.length > 0 && (
          <button
            type="button"
            onClick={copyForPlayLadder}
            className="w-full min-h-[44px] mb-6 rounded-full border border-border text-sm font-medium text-primary active:bg-surface transition"
          >
            <span aria-live="polite">{copied ? `Copied ${confirmed.length} ${confirmed.length === 1 ? 'entry' : 'entries'}` : 'Copy players for PlayLadder'}</span>
          </button>
        )}

        {promoteError && (
          <p className="text-xs text-error bg-error-subtle rounded-xl px-3 py-2 mb-4" role="alert">{promoteError}</p>
        )}

        {justPromoted && (
          <div className="flex items-center gap-3 rounded-xl border border-success/30 bg-success/5 px-4 py-3 mb-4" role="status">
            <span className="flex-1 min-w-0 text-sm text-primary">
              <span className="text-success font-semibold">✓</span> <span className="font-semibold">{justPromoted.name}</span> promoted
            </span>
            {justPromoted.phone && (
              <button
                onClick={() => messagePromoted(justPromoted)}
                className="shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold text-inverse bg-success px-3 py-1.5 rounded-full active:scale-[.98] transition"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.5h-.01a9.43 9.43 0 0 1-4.8-1.32l-.35-.2-3.56.93.95-3.47-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.99 6.67 2.77a9.37 9.37 0 0 1 2.76 6.68c0 5.2-4.24 9.43-9.45 9.43zm8.04-17.47A11.3 11.3 0 0 0 12.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.3l5.7-1.5a11.33 11.33 0 0 0 5.77 1.47h.01c6.27 0 11.37-5.1 11.37-11.36 0-3.04-1.18-5.89-3.34-8.04z"/></svg> Send WhatsApp
              </button>
            )}
            <button onClick={() => setJustPromoted(null)} aria-label="Dismiss" className="shrink-0 text-muted text-lg leading-none px-1">×</button>
          </div>
        )}

        {loading && <p className="text-muted text-sm text-center py-8">Loading…</p>}

        {!loading && (
          <div className="space-y-5">
            {/* Confirmed players */}
            {confirmedGroups.map(g => {
              const dotColor = skillDot(g.skill)
              return (
                <div key={g.skill}>
                  <div className="flex items-center gap-2 px-1 mb-2">
                    <span className={`w-2 h-2 rounded-full ${dotColor}`} />
                    <span className="text-2xs font-semibold text-muted uppercase tracking-wide">{g.skill}</span>
                    <span className="text-2xs text-muted">({g.players.length})</span>
                  </div>
                  <div className="rounded-xl overflow-hidden border border-border bg-surface divide-y divide-bg">
                    {g.players.map(p => {
                      const isExpanded = expandedId === p.id
                      return (
                        <div key={p.id}>
                          <div className="px-4 py-3 flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => toggleExpand(p.id)}
                              className="flex-1 min-w-0 flex items-center gap-3 text-left"
                            >
                              <PlayerIdentity p={p} />
                              {p.needs_partner && <span className="text-3xs text-warning-muted font-medium shrink-0">(needs partner)</span>}
                            </button>
                            <button
                              type="button"
                              onClick={() => togglePaid(p)}
                              className={`relative shrink-0 w-10 h-[22px] rounded-full transition-colors ${p.paid ? 'bg-success' : 'bg-border'}`}
                            >
                              <span className={`absolute top-[3px] left-[3px] w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${p.paid ? 'translate-x-[18px]' : ''}`} />
                            </button>
                          </div>
                          {isExpanded && (
                            <div className="px-4 pb-3 flex items-center gap-2">
                              {p.phone && (
                                <button
                                  onClick={() => messagePlayer(p)}
                                  className="inline-flex items-center gap-1.5 text-xs text-success font-medium px-3 py-1.5 rounded-full border border-success/20 active:bg-success/5 transition"
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.5h-.01a9.43 9.43 0 0 1-4.8-1.32l-.35-.2-3.56.93.95-3.47-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.99 6.67 2.77a9.37 9.37 0 0 1 2.76 6.68c0 5.2-4.24 9.43-9.45 9.43zm8.04-17.47A11.3 11.3 0 0 0 12.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.3l5.7-1.5a11.33 11.33 0 0 0 5.77 1.47h.01c6.27 0 11.37-5.1 11.37-11.36 0-3.04-1.18-5.89-3.34-8.04z"/></svg> WhatsApp
                                </button>
                              )}
                              <button
                                onClick={() => remove(p)}
                                className="text-xs text-tertiary font-medium px-3 py-1.5 rounded-full border border-tertiary/20 active:bg-error-subtle transition"
                              >
                                Remove player
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}

            {/* Waitlist — sorted by registration time */}
            {waitlisted.length > 0 && (
              <div>
                <div className="flex items-center gap-2 px-1 mb-2">
                  <span className="w-2 h-2 rounded-full bg-warning-muted" />
                  <span className="text-2xs font-semibold text-muted uppercase tracking-wide">Waitlist</span>
                  <span className="text-2xs text-muted">({waitlisted.length})</span>
                </div>
                <div className="rounded-xl overflow-hidden border border-border bg-surface divide-y divide-bg">
                  {[...waitlisted].sort((a, b) => new Date(a.created_at) - new Date(b.created_at)).map((p, idx) => {
                      const isExpanded = expandedId === p.id
                      return (
                        <div key={p.id}>
                          <div className="px-4 py-3 flex items-center gap-3">
                            <span className="text-2xs text-muted font-medium shrink-0 self-start mt-0.5">#{idx + 1}</span>
                            {/* Two lines so the name always gets the full width on
                                phones: name on top, phone + skill underneath. */}
                            <button
                              type="button"
                              onClick={() => toggleExpand(p.id)}
                              className="flex-1 min-w-0 text-left"
                            >
                              <span className="block text-sm text-primary font-medium break-words">
                                {p.partner_name ? `${p.name} & ${p.partner_name}` : p.name}
                              </span>
                              <span className="flex items-center gap-1.5 mt-0.5 text-2xs text-muted min-w-0">
                                {p.phone && <span className="shrink-0">{p.phone}</span>}
                                {showDupr && p.dupr_id && <span className="font-mono shrink-0">{p.dupr_id}</span>}
                                <span className={`shrink-0 w-1.5 h-1.5 rounded-full ${skillDot(p.skill)}`} />
                                <span className="truncate">{p.skill}</span>
                              </span>
                            </button>
                            {p.phone && (
                              <button
                                onClick={() => messagePlayer(p)}
                                aria-label={`WhatsApp ${p.name}`}
                                title="Message on WhatsApp"
                                className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full border border-border text-success active:bg-success/5 transition"
                              >
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.08 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.5h-.01a9.43 9.43 0 0 1-4.8-1.32l-.35-.2-3.56.93.95-3.47-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.89.99 6.67 2.77a9.37 9.37 0 0 1 2.76 6.68c0 5.2-4.24 9.43-9.45 9.43zm8.04-17.47A11.3 11.3 0 0 0 12.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.3l5.7-1.5a11.33 11.33 0 0 0 5.77 1.47h.01c6.27 0 11.37-5.1 11.37-11.36 0-3.04-1.18-5.89-3.34-8.04z"/></svg>
                              </button>
                            )}
                            <button
                              onClick={() => promote(p)}
                              className="shrink-0 text-xs text-success font-semibold px-3 py-1.5 rounded-full border border-success/20 active:bg-success/5 transition"
                            >
                              Promote
                            </button>
                          </div>
                          {isExpanded && (
                            <div className="px-4 pb-3 flex items-center gap-2">
                              {p.partner_name && p.partner_phone && <span className="text-2xs text-muted">Partner: {p.partner_phone}</span>}
                              <button
                                onClick={() => remove(p)}
                                className="text-xs text-tertiary font-medium px-3 py-1.5 rounded-full border border-tertiary/20 active:bg-error-subtle transition"
                              >
                                Remove
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                </div>
              </div>
            )}

            {/* Withdrew */}
            {withdrew.length > 0 && (
              <div>
                <div className="flex items-center gap-2 px-1 mb-2">
                  <span className="w-2 h-2 rounded-full bg-muted" />
                  <span className="text-2xs font-semibold text-muted uppercase tracking-wide">Withdrew</span>
                  <span className="text-2xs text-muted">({withdrew.length})</span>
                </div>
                <div className="rounded-xl overflow-hidden border border-border bg-surface divide-y divide-bg opacity-60">
                  {withdrew.map(p => (
                    <div key={p.id} className="px-4 py-3 flex items-center gap-3 line-through">
                      <PlayerIdentity p={p} />
                      <span className={`shrink-0 w-1.5 h-1.5 rounded-full ${skillDot(p.skill)}`} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {players.length === 0 && (
              <div className="rounded-xl border border-border bg-surface px-4 py-8 text-center">
                <div className="text-muted text-sm">No players yet</div>
              </div>
            )}
          </div>
        )}

        {/* Remove confirmation */}
        {removePlayer && (
          <div className="fixed inset-0 bg-black/30 flex items-end sm:items-center justify-center z-50 p-4" onClick={() => setRemovePlayer(null)}>
            <div className="bg-surface rounded-2xl w-full max-w-sm p-5 space-y-4" onClick={e => e.stopPropagation()}>
              <p className="text-sm text-primary font-medium text-center">
                Remove <strong>{removePlayer.name}</strong>?
                <br /><span className="text-xs text-muted font-normal">They will be marked as withdrew.</span>
              </p>
              <div className="flex gap-3">
                <button onClick={() => setRemovePlayer(null)} className="flex-1 py-2.5 rounded-full border border-border text-sm font-medium text-muted active:bg-bg transition">Cancel</button>
                <button onClick={confirmRemove} className="flex-1 py-2.5 rounded-full bg-tertiary text-white text-sm font-medium active:scale-[.98] transition">Remove</button>
              </div>
            </div>
          </div>
        )}

        {/* Share modal */}
        {shareModal && (
          <div className="fixed inset-0 bg-black/30 flex items-end sm:items-center justify-center z-50 p-4" onClick={() => setShareModal(false)}>
            <div className="bg-surface rounded-2xl w-full max-w-md p-5 space-y-3" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-primary">Share player list</span>
                <button onClick={() => setShareModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full text-muted active:bg-bg transition">✕</button>
              </div>
              <textarea
                className="w-full bg-bg border-0 rounded-xl p-3 text-sm text-primary resize-none focus:ring-1 focus:ring-primary/20 focus:outline-none"
                rows={12}
                value={shareText}
                onChange={e => setShareText(e.target.value)}
              />
              <button onClick={sendShare} className="w-full bg-interactive text-inverse text-sm font-semibold py-3 rounded-full active:scale-[.98] transition">Send via WhatsApp</button>
            </div>
          </div>
        )}

        {/* Email modal */}
        {emailModal && (
          <div className="fixed inset-0 bg-black/30 flex items-end sm:items-center justify-center z-50 p-4" onClick={() => { setEmailModal(false); setEmailResult(null) }}>
            <div className="bg-surface rounded-2xl w-full max-w-md p-5 space-y-3" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-primary">Email confirmed players</span>
                <button onClick={() => { setEmailModal(false); setEmailResult(null) }} className="w-8 h-8 flex items-center justify-center rounded-full text-muted active:bg-bg transition">✕</button>
              </div>
              <p className="text-xs text-muted">{confirmed.filter(p => p.email).length} player{confirmed.filter(p => p.email).length !== 1 ? 's' : ''} with email &middot; Calendar invite attached automatically</p>
              <textarea
                className="w-full bg-bg border-0 rounded-xl p-3 text-sm text-primary resize-none focus:ring-1 focus:ring-primary/20 focus:outline-none"
                rows={8}
                placeholder="Your message to players..."
                value={emailBody}
                onChange={e => setEmailBody(e.target.value)}
              />
              {emailResult && <p className={`text-xs ${emailResult.includes('sent') ? 'text-success' : 'text-error'}`}>{emailResult}</p>}
              <button
                onClick={sendEmail}
                disabled={emailSending || !emailBody.trim()}
                className="w-full bg-interactive text-inverse text-sm font-semibold py-3 rounded-full active:scale-[.98] transition disabled:opacity-50"
              >
                {emailSending ? 'Sending...' : 'Send email'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
