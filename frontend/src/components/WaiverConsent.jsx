import { useEffect, useRef, useState, useImperativeHandle, forwardRef, useCallback } from 'react'
import { api } from '../api.js'

const WAIVER_TEXT = `DISCLAIMER & WAIVER
Dink Over Coffee

Use of the facilities, equipment, courts, premises, sessions, and services of Dink Over Coffee is entirely at the sole risk of the participant or visitor.

All persons participating in sessions are required to ensure that they are medically and physically fit to undertake exercise, training, and related physical activity. Dink Over Coffee does not provide medical advice and shall not be responsible for any injury, illness, health complication, aggravation of any pre-existing condition, physical strain, disability, or other adverse consequence arising from participation in any session, activity, or use of equipment.

All participants and visitors are required to strictly follow the instructions, guidance, demonstrations, warnings, and safety directions given by the organizers, coaches, and staff of Dink Over Coffee at all times. Dink Over Coffee shall not be held liable or responsible for any injury, loss, damage, accident, or claim arising directly or indirectly from any failure, refusal, neglect, or omission on the part of any participant or visitor to follow such instructions, or from the use of equipment or performance of activities contrary to the advice of the organizers or staff.

Use of pickleball equipment, paddles, nets, courts, and other facilities must be undertaken carefully and only for their intended purpose. Any misuse of equipment, unsafe conduct, reckless behaviour, overexertion, or participation beyond one's physical limits shall be entirely at the user's own risk.

In the event of any dispute, altercation, clash, misconduct, or inappropriate behaviour between participants or visitors within the premises during a Dink Over Coffee session, the organizers reserve the right, but shall not be under any obligation, to intervene, de-escalate the situation, remove the persons involved, or take such action as deemed necessary in the interest of safety, discipline, and order. Dink Over Coffee shall not be responsible or liable for any injury, loss, damage, or claim arising out of or in connection with any such incident between participants or visitors.

Any dispute, altercation, clash, or incident occurring outside the session premises, including between participants, visitors, or staff, shall be entirely outside the scope of responsibility of Dink Over Coffee, and the organizers shall bear no liability whatsoever in relation to the same.

Any participant or visitor who intentionally, wilfully, or negligently causes damage to any equipment, courts, fixtures, fittings, or any other property shall be solely liable to pay the full cost of repair or replacement of such damaged property, as determined by the venue or Dink Over Coffee.

Personal belongings, including cash, jewellery, bags, mobile phones, and other valuables, are brought into the premises entirely at the owner's risk, and Dink Over Coffee shall not be responsible for any loss, theft, or damage to such belongings.

To the fullest extent permitted under applicable law, Dink Over Coffee, its organizers, venue owners, coaches, employees, staff, and representatives disclaim any liability for any direct, indirect, incidental, or consequential loss, injury, damage, or expense suffered by any person in connection with the use of the session, its facilities, services, or premises.

Electronic Signature Consent

By drawing your signature on the device screen, you acknowledge that the signature constitutes a valid electronic signature under Section 3A of the Information Technology Act, 2000, and is equivalent to a handwritten signature for the purposes of this disclaimer. The signature, together with the metadata recorded at the time of signing (date, time, device information), forms a complete electronic record of your acceptance of these terms.

Data Processing Consent

By signing this disclaimer, you provide your free, specific, informed, and unambiguous consent under Section 6 of the Digital Personal Data Protection Act, 2023 for Dink Over Coffee to collect, store, and process your personal data — including your name, phone number, email (if provided), signature image, and device information — for the purposes of session administration, audit, fraud prevention, and legal record-keeping. You may withdraw this consent at any time by writing to us, subject to our continuing right to retain data necessary to defend any legal claim or to comply with applicable law.

Privacy Notice

Our full privacy notice — what we collect, why we collect it, how long we keep it, and your rights — is available at our Privacy Policy page. Please read it alongside this disclaimer.`

// Below this much ink (in CSS px of stroke) it's a tap or a smudge, not a signature.
const MIN_INK = 40
const INK = '#003D30'

export default forwardRef(function WaiverConsent({ phone, name, onReady }, ref) {
  const [checking, setChecking] = useState(true)
  const [alreadySigned, setAlreadySigned] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [signature, setSignature] = useState(null) // PNG data URL once accepted
  const [sheetOpen, setSheetOpen] = useState(false)

  // The parent passes a fresh arrow each render: call the latest one.
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady

  useImperativeHandle(ref, () => ({
    getSignature: () => (alreadySigned ? null : signature)
  }), [alreadySigned, signature])

  useEffect(() => {
    if (phone.length !== 10) { setAlreadySigned(false); setChecking(false); return }
    let live = true
    setChecking(true)
    api.checkWaiver(phone)
      .then(res => { if (live) setAlreadySigned(!!res.signed) })
      .catch(() => { if (live) setAlreadySigned(false) })
      .finally(() => { if (live) setChecking(false) })
    return () => { live = false }
  }, [phone])

  // The one place readiness is decided, so a late check reply can't undo a signature.
  useEffect(() => {
    onReadyRef.current(!checking && (alreadySigned || (agreed && !!signature)))
  }, [checking, alreadySigned, agreed, signature])
  useEffect(() => () => onReadyRef.current(false), [])

  if (checking) return <p role="status" className="text-sm text-muted py-2">Checking your waiver…</p>
  if (alreadySigned) return null

  function openSheet() {
    // Drop the keyboard first so the sheet gets the whole screen.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    setSheetOpen(true)
  }

  return (
    <div className="mt-4 pt-4 border-t border-border">
      <h3 className="text-primary font-extrabold text-base">Disclaimer & Waiver</h3>
      {signature ? (
        <div className="mt-2 flex items-center gap-3">
          <img src={signature} alt="Your signature" className="h-16 flex-1 min-w-0 rounded-2xl border border-border bg-white object-contain" />
          <button type="button" onClick={openSheet} className="btn-ghost min-h-[44px] px-4 text-sm">Redo</button>
        </div>
      ) : (
        <button type="button" onClick={openSheet}
          className="mt-2 w-full min-h-[64px] rounded-2xl border-[1.5px] border-dashed border-border bg-surface-alt px-4 text-left flex items-center justify-between gap-3">
          <span>
            <span className="block text-primary font-semibold">Read & sign the waiver</span>
            <span className="block text-xs text-muted">Needed once, takes a few seconds</span>
          </span>
          <span className="text-2xl" aria-hidden="true">✍️</span>
        </button>
      )}
      {signature && <p className="mt-1 text-xs text-muted">Signed ✓ You agreed to the waiver.</p>}

      {sheetOpen && (
        <SignatureSheet
          name={name}
          onClose={() => setSheetOpen(false)}
          onDone={(png) => { setAgreed(true); setSignature(png); setSheetOpen(false) }}
        />
      )}
    </div>
  )
})

function SignatureSheet({ name, onClose, onDone }) {
  const canvasRef = useRef(null)
  const drawing = useRef(false)
  const last = useRef(null)
  const ink = useRef(0)
  const [hasInk, setHasInk] = useState(false)
  const [agreed, setAgreed] = useState(false)

  const setup = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(canvas.offsetWidth * dpr)
    canvas.height = Math.round(canvas.offsetHeight * dpr)
    const ctx = canvas.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = INK
    ctx.fillStyle = INK
    ink.current = 0
    setHasInk(false)
  }, [])

  // Lock the page behind, close on Escape.
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  // Native, non-passive pointer listeners: React's touch handlers are passive on
  // mobile, so the page would scroll instead of drawing.
  useEffect(() => {
    const canvas = canvasRef.current
    setup()
    const pos = (e) => {
      const r = canvas.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    const down = (e) => {
      e.preventDefault()
      canvas.setPointerCapture?.(e.pointerId)
      drawing.current = true
      const p = pos(e)
      last.current = p
      const ctx = canvas.getContext('2d')
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.25, 0, Math.PI * 2); ctx.fill()
    }
    const move = (e) => {
      if (!drawing.current) return
      e.preventDefault()
      const ctx = canvas.getContext('2d')
      const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]
      for (const ev of (events.length ? events : [e])) {
        const p = pos(ev)
        const l = last.current
        ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(p.x, p.y); ctx.stroke()
        ink.current += Math.hypot(p.x - l.x, p.y - l.y)
        last.current = p
      }
      if (ink.current >= MIN_INK) setHasInk(true)
    }
    const up = () => { drawing.current = false }
    const opts = { passive: false }
    canvas.addEventListener('pointerdown', down, opts)
    canvas.addEventListener('pointermove', move, opts)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    // Belt and braces for older iOS: stop the touch from scrolling the sheet.
    const stopTouch = (e) => e.preventDefault()
    canvas.addEventListener('touchstart', stopTouch, opts)
    canvas.addEventListener('touchmove', stopTouch, opts)
    // Rotating the phone resizes the pad: start it fresh at the new size.
    const onResize = () => setup()
    window.addEventListener('orientationchange', onResize)
    return () => {
      canvas.removeEventListener('pointerdown', down, opts)
      canvas.removeEventListener('pointermove', move, opts)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
      canvas.removeEventListener('touchstart', stopTouch, opts)
      canvas.removeEventListener('touchmove', stopTouch, opts)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [setup])

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-5" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="sign-title"
        className="animate-sheet-up max-h-[94vh] w-full overflow-y-auto overscroll-contain rounded-t-[28px] bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:max-w-md sm:rounded-[28px]"
        onClick={e => e.stopPropagation()}>
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border sm:hidden" aria-hidden="true" />
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow text-secondary">Waiver</p>
            <h2 id="sign-title" className="heading-md text-primary truncate">Read, then sign</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-[1.5px] border-border text-xl text-muted">×</button>
        </div>
        <div className="max-h-[28vh] overflow-y-auto rounded-2xl border border-border bg-surface-alt px-4 py-3" tabIndex={0} aria-label="Waiver text">
          <p className="text-xs text-secondary leading-relaxed whitespace-pre-line">{WAIVER_TEXT}</p>
        </div>
        <label className="mt-3 flex items-start gap-3 cursor-pointer">
          <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)}
            className="accent-interactive mt-0.5 h-5 w-5 shrink-0" />
          <span className="text-sm text-primary">I have read and agree to the above waiver and consent to participate at my own risk.</span>
        </label>
        <p className="mt-4 mb-1 text-xs font-semibold text-primary">Signature{name ? ` · ${name}` : ''}</p>
        <div className="relative">
          <canvas
            ref={canvasRef}
            aria-label="Signature pad: draw your signature with your finger"
            className="block w-full h-44 rounded-2xl border-[1.5px] border-border bg-white cursor-crosshair touch-none select-none"
          />
          <div className="pointer-events-none absolute inset-x-6 bottom-10 border-b border-dashed border-[#003D30]/30" aria-hidden="true" />
          {!hasInk && (
            <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-[#003D30]/40" aria-hidden="true">Sign with your finger</p>
          )}
        </div>
        <div className="mt-5 grid grid-cols-[auto_1fr] gap-3">
          <button type="button" className="btn-ghost min-h-[56px] px-5" onClick={setup}>Clear</button>
          <button type="button" className="btn-primary min-h-[56px] text-lg" disabled={!hasInk || !agreed}
            onClick={() => onDone(canvasRef.current.toDataURL('image/png'))}>
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
