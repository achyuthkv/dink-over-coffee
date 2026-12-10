import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, CASHFREE_MODE, PAYMENTS_ENABLED } from '../api.js'
import { getCashfree } from '../lib/loadCashfree.js'
import SessionCard from './SessionCard.jsx'
import WaiverConsent from './WaiverConsent.jsx'
import HoldTimer from './HoldTimer.jsx'
import { CourtLines, LoadingNote, Skeleton } from './brand.jsx'

const ALL_SKILL_LEVELS = ['Beginner', 'Intermediate', 'Advanced']
const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']

function fmtShort(date, time) {
  if (!date) return time || ''
  const dt = new Date(date + 'T00:00:00')
  if (isNaN(dt)) return `${date} ${time || ''}`
  return `${DAYS[dt.getDay()]} ${dt.getDate()} ${time || ''}`.trim()
}

export default function RegisterTab() {
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('doc_player') || '{}')
      const skill = ALL_SKILL_LEVELS.includes(saved.skill) ? saved.skill : ''
      return { name: saved.name || '', phone: saved.phone || '', email: saved.email || '', skill, duprId: saved.duprId || '', partnerName: saved.partnerName || '', partnerPhone: saved.partnerPhone || '', partnerDuprId: saved.partnerDuprId || '' }
    } catch { return { name: '', phone: '', email: '', skill: '', duprId: '', partnerName: '', partnerPhone: '', partnerDuprId: '' } }
  })
  const [hasPartner, setHasPartner] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [holdExpiresAt, setHoldExpiresAt] = useState(null)
  const [success, setSuccess] = useState(null)
  const [waitlistSuccess, setWaitlistSuccess] = useState(null)
  const [players, setPlayers] = useState([])
  const [loadingPlayers, setLoadingPlayers] = useState(false)
  const formRef = useRef(null)
  const stripRef = useRef(null)
  const [qrIndex, setQrIndex] = useState(0)
  const [waiverSigned, setWaiverSigned] = useState(false)
  const waiverRef = useRef(null)
  const [searchParams] = useSearchParams()

  async function load(silent) {
    if (!silent) setLoading(true)
    setError(null)
    try {
      const { sessions } = await api.listSessions()
      setSessions(sessions)
      // Never leave the page blank: keep the current pick, else the one in
      // the link, else the next session with spots left (or just the next).
      const fallback = sessions.find(s => Number(s.maxSlots || 0) - Number(s.takenSlots || 0) > 0) || sessions[0] || null
      setSelected(prev => {
        if (prev) return sessions.find(s => s.id === prev.id) || fallback
        const paramId = searchParams.get('session')
        return (paramId && sessions.find(s => s.id === paramId)) || fallback
      })
    } catch (e) {
      if (!silent) setError(e.message || 'Could not load sessions')
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  // Keep the picked chip in view in the sideways strip (no page scroll).
  useEffect(() => {
    const strip = stripRef.current
    const chip = strip?.querySelector('[aria-pressed="true"]')
    if (!strip || !chip) return
    const left = chip.offsetLeft - strip.offsetLeft
    if (left < strip.scrollLeft || left + chip.offsetWidth > strip.scrollLeft + strip.clientWidth) {
      strip.scrollTo({ left: Math.max(0, left - 16), behavior: 'smooth' })
    }
  }, [selected?.id, loading])
  useEffect(() => { if (PAYMENTS_ENABLED && selected) getCashfree(CASHFREE_MODE) }, [selected])

  useEffect(() => {
    if (selected) loadPlayers(selected.id)
  }, [selected?.id])

  useEffect(() => {
    const interval = setInterval(() => {
      load(true)
      if (selected) loadPlayers(selected.id, true)
    }, 15000)
    return () => clearInterval(interval)
  }, [selected])

  const beginnerAllowed = !selected || selected.beginnerSlots === null || selected.beginnerSlots === undefined || selected.beginnerSlots > 0
  const skillLevels = beginnerAllowed ? ALL_SKILL_LEVELS : ALL_SKILL_LEVELS.filter(s => s !== 'Beginner')

  // Keep the skill pick valid for whichever session is showing, however it got
  // picked (tap, link, default, or a refresh that filled the beginner spots).
  // With no beginner spots, Intermediate is the default.
  useEffect(() => {
    if (!selected) return
    setForm(f => {
      if (!beginnerAllowed && (f.skill === 'Beginner' || !ALL_SKILL_LEVELS.includes(f.skill))) return { ...f, skill: 'Intermediate' }
      if (!ALL_SKILL_LEVELS.includes(f.skill) && f.skill !== '') return { ...f, skill: '' }
      return f
    })
  }, [selected?.id, beginnerAllowed])

  function handleSelect(session) {
    setSelected(session)
    setHasPartner(null)
    loadPlayers(session.id)
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100)
  }

  async function loadPlayers(sessionId, silent) {
    if (!silent) setLoadingPlayers(true)
    try {
      const { players } = await api.listPlayers(sessionId)
      setPlayers(players)
    } catch { setPlayers([]) }
    finally { if (!silent) setLoadingPlayers(false) }
  }

  function update(k, v) {
    setForm(f => ({ ...f, [k]: v }))
  }

  const isDoubles = selected?.event_type === 'dupr_doubles' || selected?.event_type === 'dupr_teams'
  const isTeamsOnly = selected?.event_type === 'dupr_teams'
  const isNonPickleball = selected?.event_type === 'non_pickleball'
  const skillNotRequired = isNonPickleball || isDoubles
  const effectiveHasPartner = isTeamsOnly ? true : hasPartner

  function validate() {
    if (!selected) return 'Pick a session first'
    if (!form.name.trim() || form.name.trim().length < 2) return 'Enter your name'
    if (!/^[0-9]{10}$/.test(form.phone.trim())) return 'Enter a valid 10-digit phone number'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Enter a valid email address'
    if (!skillNotRequired && !form.skill) return 'Select your skill level'
    if (!skillNotRequired && !skillLevels.includes(form.skill)) return 'Select your skill level'
    if (isDoubles && !isTeamsOnly && hasPartner === null) return 'Please select whether you have a partner'
    if (isDoubles && effectiveHasPartner) {
      if (!form.partnerName.trim() || form.partnerName.trim().length < 2) return 'Enter your partner\'s name'
      if (!/^[0-9]{10}$/.test(form.partnerPhone.trim())) return 'Enter a valid 10-digit phone number for your partner'
      if (isTeamsOnly && form.partnerDuprId.trim().length < 3) return 'Enter a valid partner DUPR ID'
    }
    return null
  }

  const hasSplit = selected && selected.beginnerSlots != null && Number(selected.beginnerSlots) > 0
  const noBeginner = selected && selected.beginnerSlots != null && Number(selected.beginnerSlots) === 0
  const isBeginner = form.skill === 'Beginner'

  let slotsFull = false
  let waitlistAvailable = false

  if (selected) {
    if (hasSplit) {
      if (isBeginner) {
        const beginnerRemaining = Math.max(0, Number(selected.beginnerSlots) - Number(selected.beginnerTaken || 0))
        slotsFull = beginnerRemaining <= 0
        const bWlMax = Number(selected.beginnerWaitlistMax || 0)
        const bWlCount = Number(selected.beginnerWaitlistCount || 0)
        waitlistAvailable = slotsFull && bWlMax > 0 && bWlCount < bWlMax
      } else {
        const otherSlots = Number(selected.maxSlots) - Number(selected.beginnerSlots)
        const beginnerOverflow = Math.max(0, Number(selected.beginnerTaken || 0) - Number(selected.beginnerSlots))
        const otherRemaining = Math.max(0, otherSlots - beginnerOverflow - Number(selected.otherTaken || 0))
        slotsFull = otherRemaining <= 0
        const wlMax = Number(selected.waitlistMax || 0)
        const wlCount = Number(selected.otherWaitlistCount || 0)
        waitlistAvailable = slotsFull && wlMax > 0 && wlCount < wlMax
      }
    } else {
      slotsFull = Number(selected.takenSlots || 0) >= Number(selected.maxSlots || 0)
      const wlMax = Number(selected.waitlistMax || 0)
      const wlCount = Number(selected.waitlistCount || 0)
      waitlistAvailable = slotsFull && wlMax > 0 && wlCount < wlMax
    }
  }

  async function saveWaiverIfNeeded() {
    const sig = waiverRef.current?.getSignature()
    if (sig) {
      await api.signWaiver(form.phone.trim(), form.name.trim(), sig).catch(() => {})
    }
  }

  async function handleWaitlist() {
    const v = validate()
    if (v) { setError(v); return }
    setError(null); setSubmitting(true)
    try {
      await saveWaiverIfNeeded();
      const player = {
        name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim(),
        skill: skillNotRequired ? 'N/A' : form.skill,
        ...(!isNonPickleball && form.duprId.trim() && { duprId: form.duprId.trim() }),
        ...(isDoubles && effectiveHasPartner && { partnerName: form.partnerName.trim(), partnerPhone: form.partnerPhone.trim() }),
        ...(isDoubles && effectiveHasPartner && form.partnerDuprId.trim() && { partnerDuprId: form.partnerDuprId.trim() }),
        ...(isDoubles && !isTeamsOnly && !hasPartner && { needsPartner: true })
      }
      const res = await api.joinWaitlist(selected.id, player)
      if (res.alreadyRegistered) {
        setError('You are already registered for this session. Please check the phone number.')
        setSubmitting(false)
        return
      }
      if (res.alreadyWaitlisted) {
        setError('You are already on the waitlist for this session. Please check the phone number.')
        setSubmitting(false)
        return
      }
      setWaitlistSuccess({ session: selected, player, position: res.position })
      localStorage.setItem('doc_player', JSON.stringify({ name: player.name, phone: player.phone, email: player.email || '', skill: player.skill, duprId: player.duprId || '', partnerName: player.partnerName || '', partnerPhone: player.partnerPhone || '', partnerDuprId: player.partnerDuprId || '' }))
      setForm({ name: '', phone: '', email: '', skill: 'Beginner', duprId: '', partnerName: '', partnerPhone: '', partnerDuprId: '' })
      setSelected(null)
      await load()
    } catch (e) {
      setError(e.message || 'Could not join waitlist')
    } finally {
      setSubmitting(false)
    }
  }

  async function handlePay() {
    const v = validate()
    if (v) { setError(v); return }
    setError(null); setSubmitting(true)
    try {
      await saveWaiverIfNeeded();
      const player = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        skill: skillNotRequired ? 'N/A' : form.skill,
        ...(!isNonPickleball && form.duprId.trim() && { duprId: form.duprId.trim() }),
        ...(isDoubles && effectiveHasPartner === true && { isTeam: true, partnerName: form.partnerName.trim(), partnerPhone: form.partnerPhone.trim() }),
        ...(isDoubles && effectiveHasPartner === true && form.partnerDuprId.trim() && { partnerDuprId: form.partnerDuprId.trim() }),
        ...(isDoubles && !isTeamsOnly && hasPartner === false && { needsPartner: true })
      }

      if (!PAYMENTS_ENABLED || Number(selected.price) === 0) {
        const res = await api.registerFree(selected.id, player)
        if (res.alreadyRegistered) {
          setError('You are already registered for this session. Please check the phone number.')
          setSubmitting(false)
          return
        }
        setSuccess({ session: selected, player, isTeam: player.isTeam })
        localStorage.setItem('doc_player', JSON.stringify({ name: player.name, phone: player.phone, email: player.email || '', skill: player.skill, duprId: player.duprId || '', partnerName: player.partnerName || '', partnerPhone: player.partnerPhone || '', partnerDuprId: player.partnerDuprId || '' }))
        setForm({ name: '', phone: '', email: '', skill: '', duprId: '', partnerName: '', partnerPhone: '', partnerDuprId: '' })
        setSelected(null)
        await load()
        setSubmitting(false)
        return
      }

      const order = await api.createOrder(selected.id, player)
      setHoldExpiresAt(order.expiresAt)
      await openCheckout(order, player)
    } catch (e) {
      setError(e.message || 'Could not start payment')
      setSubmitting(false)
    }
  }

  async function openCheckout(order, player) {
    let cashfree
    try { cashfree = await getCashfree(CASHFREE_MODE) } catch {
      setError('Payment gateway failed to load. Check your network.')
      setSubmitting(false)
      setHoldExpiresAt(null)
      return
    }

    const result = await cashfree.checkout({
      paymentSessionId: order.paymentSessionId,
      redirectTarget: '_modal'
    })

    // Cashfree's checkout() Promise has three terminal states -- handling
    // only `error` would misreport "closed the modal without paying" as a
    // failure, so all three get a distinct outcome.
    if (result.error) {
      // SDK/network error OR the customer just dismissed the modal --
      // neither means the payment failed, so no "Payment failed" toast here.
      setError('Payment was not completed.')
      setSubmitting(false)
      setHoldExpiresAt(null)
      return
    }

    if (result.redirect) {
      // Only fires for non-modal redirect targets; kept as a defensive
      // no-op since this flow always uses "_modal".
      return
    }

    if (result.paymentDetails) {
      // An attempt was submitted -- it may have succeeded or failed at the
      // bank. Never trust this alone; the backend re-fetches order status.
      try {
        await api.confirmPayment({ holdId: order.holdId, sessionId: order.sessionId, orderId: order.orderId })
        setSuccess({ session: selected, player, isTeam: player.isTeam })
        localStorage.setItem('doc_player', JSON.stringify({ name: player.name, phone: player.phone, email: player.email || '', skill: player.skill, duprId: player.duprId || '', partnerName: player.partnerName || '', partnerPhone: player.partnerPhone || '', partnerDuprId: player.partnerDuprId || '' }))
        setForm({ name: '', phone: '', email: '', skill: '', duprId: '', partnerName: '', partnerPhone: '', partnerDuprId: '' })
        setSelected(null)
        await load()
      } catch (e) {
        setError(e.message || 'Payment confirmation failed')
      } finally {
        setSubmitting(false)
        setHoldExpiresAt(null)
      }
      return
    }

    setSubmitting(false)
    setHoldExpiresAt(null)
  }

  if (waitlistSuccess) {
    return (
      <div className="card text-center">
        <p className="hand -rotate-2 text-[1.9rem] text-coffee">hang tight</p>
        <h2 className="mt-1 heading-md text-primary">You're on the waitlist!</h2>
        <p className="mt-1 text-primary text-sm">
          Position #{waitlistSuccess.position} · {waitlistSuccess.session.venue} · {fmtShort(waitlistSuccess.session.date, waitlistSuccess.session.time)}
        </p>
        <p className="mt-2 text-secondary text-xs">We'll promote you if a slot opens up.</p>
        <button className="btn-ghost w-full mt-5 min-h-[52px] uppercase tracking-[0.1em]" onClick={() => setWaitlistSuccess(null)}>Back</button>
      </div>
    )
  }

  if (success) {
    const accounts = success.session.upiAccounts || []
    const tn = encodeURIComponent(success.session.venue + ' ' + fmtShort(success.session.date, success.session.time))
    const successIsTeamsOnly = success.session.event_type === 'dupr_teams'
    const amt = successIsTeamsOnly ? success.session.price : success.isTeam ? success.session.price * 2 : success.session.price
    const upiParams = (pa) => `pa=${encodeURIComponent(pa)}&pn=Dink%20Over%20Coffee&am=${amt}&cu=INR&tn=${tn}`

    const upiApps = [
      { name: 'Google Pay', scheme: (pa) => `tez://upi/pay?${upiParams(pa)}` },
      { name: 'PhonePe', scheme: (pa) => `phonepe://pay?${upiParams(pa)}` },
      { name: 'Paytm', scheme: (pa) => `paytm://upi/pay?${upiParams(pa)}` },
      { name: 'Other UPI', scheme: (pa) => `upi://pay?${upiParams(pa)}` },
    ]

    const currentAccount = accounts[qrIndex] || accounts[0]

    return (
      <div className="space-y-4">
      <div className="on-block block-panel relative isolate overflow-hidden p-8 text-center sm:p-10">
        <CourtLines />
        <p className="hand -rotate-3 text-[2rem] text-lime">see you on the court!</p>
        <h2 className="mt-1 display-xl text-[clamp(2.75rem,9vw,4rem)]">You&apos;re in.</h2>
        <p className="mt-3 text-[15px] font-bold text-mint">
          {success.session.venue} · {fmtShort(success.session.date, success.session.time)}
        </p>
      </div>
      <div className="card text-center">
        {accounts.length > 0 && Number(success.session.price) > 0 && (
          <div>
            <p className="eyebrow text-muted">Pay to confirm</p>
            <p className="mb-4 mt-1 text-[2.5rem] font-black leading-none text-primary">₹{amt}</p>

            {accounts.length > 1 && (
              <div className="flex flex-wrap gap-2 mb-4">
                {accounts.map((acc, i) => (
                  <button
                    key={acc.id}
                    onClick={() => setQrIndex(i)}
                    className={`shrink-0 rounded-2xl border-[1.5px] px-4 py-2 text-left transition ${i === qrIndex ? 'border-border-strong bg-surface-alt' : 'border-border'}`}
                  >
                    <p className="text-xs font-semibold text-primary">{acc.label}</p>
                    <p className="text-xs text-muted mt-0.5">{acc.upi_id}</p>
                  </button>
                ))}
              </div>
            )}

            {currentAccount?.qr_image_url && (
              <div className="mb-4">
                <img src={currentAccount.qr_image_url} alt="UPI QR Code" className="mx-auto w-52 h-52 rounded-2xl bg-white p-2 object-contain" />
              </div>
            )}

            <div className="rounded-3xl border-[1.5px] border-border px-4 py-3 mb-3">
              <p className="text-xs text-muted">Pay to</p>
              <p className="text-sm font-semibold text-primary mt-0.5">{currentAccount?.label}</p>
              <p className="text-xs text-secondary mt-0.5">{currentAccount?.upi_id}</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {upiApps.map(app => (
                <a
                  key={app.name}
                  href={app.scheme(currentAccount?.upi_id || '')}
                  className="flex min-h-[48px] items-center justify-center rounded-full border-[1.5px] border-border-strong px-3 text-sm font-bold text-primary transition hover:bg-surface-alt active:scale-[.98] no-underline"
                >
                  {app.name}
                </a>
              ))}
            </div>
            <p className="text-xs text-secondary mt-3">Opens your UPI app with amount pre-filled</p>
          </div>
        )}
        <button className="text-sm font-bold text-secondary underline underline-offset-4 mt-4" onClick={() => { setSuccess(null); setQrIndex(0) }}>Book another</button>
      </div>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Session picker — compact horizontal strip */}
      <section>
        <div className="flex items-center justify-between">
          <h2 className="heading-md text-primary">Pick a session</h2>
          <button onClick={load} title="Refresh" aria-label="Refresh sessions" className="w-10 h-10 flex items-center justify-center rounded-full border-[1.5px] border-border text-secondary hover:bg-surface-alt transition">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
          </button>
        </div>
        {loading && (
          <div className="mt-3">
            <div className="flex gap-2 overflow-hidden py-1">
              {[0, 1, 2].map(i => <Skeleton key={i} className="h-[92px] w-[200px] shrink-0 rounded-3xl border-[1.5px] border-border" />)}
            </div>
            <Skeleton className="mt-5 h-[150px] w-full rounded-[28px] border-[1.5px] border-border" />
            <LoadingNote className="mt-4">finding you a court…</LoadingNote>
          </div>
        )}
        {!loading && sessions.length === 0 && (
          <div className="mt-3 card text-center"><p className="hand text-[1.8rem] text-coffee">courts are resting</p><p className="mt-1 text-[15px] text-muted">No sessions scheduled yet. New ones go up in the WhatsApp group first.</p></div>
        )}
        {!loading && sessions.length > 0 && (
          <div ref={stripRef} className="mt-3 flex gap-2 overflow-x-auto py-1 -mx-1 px-1 snap-x">
            {sessions.map(s => {
              const taken = Number(s.takenSlots || 0)
              const max = Number(s.maxSlots || 0)
              const remaining = Math.max(0, max - taken)
              const full = remaining <= 0
              const isSelected = selected?.id === s.id
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelect(s)}
                  aria-pressed={isSelected}
                  className={`snap-start shrink-0 rounded-3xl border-[1.5px] px-5 py-3.5 text-left transition ease-spring active:scale-[.98] ${
                    isSelected
                      ? 'on-block border-transparent bg-block text-on-block shadow-[var(--block-edge)] [&_.text-primary]:text-on-block [&_.text-muted]:text-on-block-muted [&_.text-secondary]:text-lime'
                      : full
                      ? 'border-border opacity-60'
                      : 'border-border hover:border-border-strong'
                  }`}
                >
                  <p className="text-primary text-[15px] font-extrabold whitespace-nowrap">{fmtShort(s.date, s.time)}</p>
                  {s.title && <p className="text-muted text-xs mt-0.5 whitespace-nowrap">{s.title}</p>}
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className={`text-xs font-medium ${full ? 'text-error' : 'text-secondary'}`}>
                      {full ? 'Full' : `${remaining} left`}
                    </span>
                    <span className="text-muted text-xs">· {Number(s.price) === 0 ? 'Free' : s.event_type === 'dupr_teams' ? `₹${s.price} per team` : `₹${s.price} per person`}</span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </section>

      {/* Selected session details */}
      {selected && (
        <section>
          <SessionCard
            session={selected}
            selected={true}
            onSelect={() => {}}
          />
        </section>
      )}

      {/* Who's playing */}
      {selected && players.length > 0 && (
        <section className="card">
          <h2 className="heading-md text-primary">{isNonPickleball ? "Who's going" : "Who's playing"}</h2>
          {loadingPlayers ? (
            <div className="mt-3 flex flex-wrap gap-1.5">{[64, 88, 72, 56].map((w, i) => <Skeleton key={i} className="h-7 rounded-full" style={{ width: w }} />)}</div>
          ) : skillNotRequired ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {players.filter(p => p.status !== 'waitlisted').map((p, i) => (
                <span key={i} className="inline-flex items-center rounded-full bg-interactive/10 px-2.5 py-1 text-xs font-medium text-secondary">
                  {p.partner_name ? `${p.name} & ${p.partner_name}` : (p.name || 'Player')}
                </span>
              ))}
            </div>
          ) : (
            <div className="mt-3 space-y-2.5">
              {['Beginner', 'Intermediate', 'Advanced'].map(skill => {
                const group = players.filter(p => p.status !== 'waitlisted' && p.skill === skill)
                if (group.length === 0) return null
                const dotColor = skill === 'Beginner' ? 'bg-skill-beginner' : skill === 'Advanced' ? 'bg-skill-advanced' : 'bg-skill-intermediate'
                return (
                  <div key={skill}>
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className={`inline-block w-1.5 h-1.5 rounded-full ${dotColor}`} />
                      <span className="text-[11px] font-semibold text-secondary uppercase tracking-wide">{skill} ({group.length})</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {group.map((p, i) => (
                        <span key={i} className="inline-flex items-center rounded-full bg-interactive/10 px-2.5 py-1 text-xs font-medium text-secondary">
                          {p.partner_name ? `${p.name} & ${p.partner_name}` : p.needs_partner ? `${p.name} (needs partner)` : (p.name || 'Player')}
                        </span>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {players.filter(p => p.status === 'waitlisted').length > 0 && (
            <div className="mt-3 pt-2.5 border-t border-border">
              <span className="text-xs font-semibold text-warning-muted uppercase">Waitlist</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {players.filter(p => p.status === 'waitlisted').map((p, i) => (
                  <span key={i} className="inline-flex items-center rounded-full bg-warning/10 px-2.5 py-1 text-xs font-medium text-warning-muted">
                    {p.partner_name ? `${p.name} & ${p.partner_name}` : (p.name || 'Player')}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Registration form */}
      {selected && (
        <section ref={formRef} className="card">
          <h2 className="heading-md text-primary">Your details</h2>
          <div className="mt-3 space-y-3">
            <div className="md:grid md:grid-cols-2 md:gap-3 space-y-3 md:space-y-0">
              <div>
                <label className="text-xs font-semibold text-primary">Name <span className="text-error">*</span></label>
                <input className="input mt-1" autoComplete="name" value={form.name} onChange={e => update('name', e.target.value)} placeholder="Akhil K" required />
                {form.name.length > 0 && form.name.trim().length < 2 && (
                  <p className="text-xs font-semibold text-error mt-1.5 ml-4">Name must be at least 2 characters</p>
                )}
              </div>
              <div>
                <label className="text-xs font-semibold text-primary">Phone <span className="text-error">*</span></label>
                <input className="input mt-1" autoComplete="tel" inputMode="numeric" value={form.phone} onChange={e => update('phone', e.target.value.replace(/[^0-9]/g, '').slice(0, 10))} placeholder="98xxxxxxxx" maxLength={10} required />
                {form.phone.length > 0 && form.phone.length < 10 && (
                  <p className="text-xs font-semibold text-error mt-1.5 ml-4">Enter a valid 10-digit phone number</p>
                )}
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-primary">Email <span className="text-error">*</span></label>
              <input className="input mt-1" autoComplete="email" type="email" value={form.email} onChange={e => update('email', e.target.value)} placeholder="you@example.com" required />
              {form.email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) && (
                <p className="text-xs font-semibold text-error mt-1.5 ml-4">Enter a valid email address</p>
              )}
            </div>
            {!skillNotRequired && (
            <div>
              <label className="text-xs font-semibold text-primary">Skill level</label>
              <div className={`grid gap-2 mt-1 ${skillLevels.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {skillLevels.map(s => {
                  const active = form.skill === s
                  const colors = s === 'Beginner'
                    ? active ? 'border-skill-beginner bg-skill-beginner text-inverse' : 'border-border-muted text-skill-beginner'
                    : s === 'Intermediate'
                    ? active ? 'border-skill-intermediate bg-skill-intermediate text-inverse' : 'border-border-muted text-skill-intermediate'
                    : active ? 'border-skill-advanced bg-skill-advanced text-inverse' : 'border-border-muted text-skill-advanced'
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => update('skill', s)}
                      className={`rounded-2xl border px-2 py-2 text-xs sm:text-sm font-medium transition truncate ${colors}`}
                    >{s}</button>
                  )
                })}
              </div>
            </div>
            )}
          </div>

          {(selected?.event_type === 'dupr' || selected?.event_type === 'dupr_doubles' || selected?.event_type === 'dupr_teams') && (
            <div className="mt-3">
              <label className="text-xs font-semibold text-primary">DUPR ID <span className="text-error">*</span></label>
              <input className="input mt-1" value={form.duprId} onChange={e => update('duprId', e.target.value)} placeholder="e.g. 123456789" required />
              {(form.duprId || '').length > 0 && form.duprId.trim().length < 3 && (
                <p className="text-xs font-semibold text-error mt-1.5 ml-4">Enter a valid DUPR ID</p>
              )}
            </div>
          )}

          {isDoubles && (
            <div className="mt-4 pt-4 border-t border-border">
              {isTeamsOnly ? (
                <h3 className="text-primary font-extrabold text-base">Your partner's details</h3>
              ) : (
                <>
                  <h3 className="text-primary font-extrabold text-base">Do you have a partner?</h3>
                  <div className="mt-2 flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" name="hasPartner" checked={hasPartner === true} onChange={() => setHasPartner(true)} className="accent-primary" />
                      <span className="text-sm text-primary">Yes</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" name="hasPartner" checked={hasPartner === false} onChange={() => setHasPartner(false)} className="accent-primary" />
                      <span className="text-sm text-primary">No</span>
                    </label>
                  </div>
                </>
              )}

              {effectiveHasPartner === true && (
                <div className="mt-3 space-y-3">
                  <div className="md:grid md:grid-cols-2 md:gap-3 space-y-3 md:space-y-0">
                    <div>
                      <label className="text-xs font-semibold text-primary">Partner name <span className="text-error">*</span></label>
                      <input className="input mt-1" value={form.partnerName} onChange={e => update('partnerName', e.target.value)} placeholder="Partner's name" required />
                      {form.partnerName.length > 0 && form.partnerName.trim().length < 2 && (
                        <p className="text-xs font-semibold text-error mt-1.5 ml-4">Name must be at least 2 characters</p>
                      )}
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-primary">Partner phone <span className="text-error">*</span></label>
                      <input className="input mt-1" inputMode="numeric" value={form.partnerPhone} onChange={e => update('partnerPhone', e.target.value.replace(/[^0-9]/g, '').slice(0, 10))} placeholder="98xxxxxxxx" maxLength={10} required />
                      {form.partnerPhone.length > 0 && form.partnerPhone.length < 10 && (
                        <p className="text-xs font-semibold text-error mt-1.5 ml-4">Enter a valid 10-digit phone number</p>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-primary">Partner DUPR ID <span className="text-error">*</span></label>
                    <input className="input mt-1" value={form.partnerDuprId} onChange={e => update('partnerDuprId', e.target.value)} placeholder="e.g. 123456789" required />
                    {(form.partnerDuprId || '').length > 0 && form.partnerDuprId.trim().length < 3 && (
                      <p className="text-xs font-semibold text-error mt-1.5 ml-4">Enter a valid DUPR ID</p>
                    )}
                  </div>
                </div>
              )}

              {!isTeamsOnly && hasPartner === false && (
                <p className="mt-3 text-sm text-secondary bg-surface-alt rounded-2xl px-4 py-3">
                  No worries! We'll find you a partner.
                </p>
              )}
            </div>
          )}

          {form.phone.length === 10 && form.name.trim().length >= 2 && (
            <WaiverConsent
              ref={waiverRef}
              phone={form.phone}
              name={form.name.trim()}
              onReady={(ready) => setWaiverSigned(ready)}
            />
          )}

          {error && <div className="mt-3 text-sm text-error">{error}</div>}

          <button
            className="w-full mt-4 btn-primary"
            onClick={waitlistAvailable ? handleWaitlist : handlePay}
            disabled={submitting || !waiverSigned || (slotsFull && !waitlistAvailable) || !form.name.trim() || form.name.trim().length < 2 || form.phone.length !== 10 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) || (!skillNotRequired && !skillLevels.includes(form.skill)) || ((selected?.event_type === 'dupr' || selected?.event_type === 'dupr_doubles' || selected?.event_type === 'dupr_teams') && form.duprId.trim().length < 3) || (isDoubles && !isTeamsOnly && hasPartner === null) || (isDoubles && effectiveHasPartner && (!form.partnerName.trim() || form.partnerName.trim().length < 2 || form.partnerPhone.length !== 10 || form.partnerDuprId.trim().length < 3))}
          >
            {submitting ? 'Processing…' : slotsFull && !waitlistAvailable ? 'Full' : waitlistAvailable ? 'Join Waitlist' : (PAYMENTS_ENABLED && Number(selected.price) > 0) ? `Pay ₹${isTeamsOnly ? selected.price : (isDoubles && effectiveHasPartner === true) ? selected.price * 2 : selected.price} & confirm` : 'Register'}
          </button>
          {waitlistAvailable && <p className="text-xs text-warning-muted mt-2 text-center">{isBeginner ? 'Beginner' : 'Non-beginner'} slots full. Join the waitlist — we'll add you if a spot opens.</p>}
          {slotsFull && !waitlistAvailable && <p className="text-xs text-error mt-2 text-center">No slots or waitlist available for your skill level.</p>}
          {!slotsFull && !waitlistAvailable && PAYMENTS_ENABLED && Number(selected.price) > 0 && (
            holdExpiresAt
              ? <HoldTimer expiresAt={holdExpiresAt} />
              : <p className="text-xs text-secondary mt-2 text-center">Slot held for 5 min while you pay.</p>
          )}
        </section>
      )}

      {!selected && error && <div className="text-sm text-error">{error}</div>}
    </div>
  )
}
