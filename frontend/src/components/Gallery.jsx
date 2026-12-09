import { useCallback, useEffect, useRef, useState } from 'react'
import { GALLERY } from '../data/gallery.js'
import { WHATSAPP_URL } from './brand.jsx'

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function caption(p) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(p.date || '') ? new Date(p.date + 'T00:00:00') : null
  const when = d ? `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}` : ''
  return [when, p.place].filter(Boolean).join(' · ')
}

// On wide screens: one big photo and four small ones, the last showing
// "+N more". On phones: a swipeable row. Any photo opens full screen.
export default function Gallery({ photos = GALLERY }) {
  const [open, setOpen] = useState(null) // index of the photo shown full screen
  if (!photos.length) return null

  const shown = photos.slice(0, 5)
  const more = photos.length - shown.length

  return (
    <section aria-labelledby="gallery-title" className="mx-auto max-w-[1360px] px-4 pb-12 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <p className="hand -rotate-2 text-[1.9rem] text-coffee">every session ends like this</p>
          <h2 id="gallery-title" className="heading-lg mt-1 text-primary">The crew</h2>
        </div>
        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-secondary underline underline-offset-4">
          Took a photo at a session? Send it on WhatsApp
        </a>
      </div>

      {/* Phones: swipe */}
      <ul className="scrollbar-hide -mx-4 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 sm:hidden">
        {photos.map((p, i) => (
          <li key={p.src} className="w-[82%] shrink-0 snap-center">
            <Tile photo={p} onOpen={() => setOpen(i)} className="aspect-[4/3]" />
          </li>
        ))}
      </ul>

      {/* Wider screens: mosaic */}
      <ul className="mt-6 hidden auto-rows-[180px] grid-cols-4 gap-4 sm:grid lg:auto-rows-[220px]">
        {shown.map((p, i) => (
          <li key={p.src} className={i === 0 ? 'col-span-2 row-span-2' : ''}>
            <Tile
              photo={p}
              onOpen={() => setOpen(i)}
              className="h-full"
              more={i === shown.length - 1 && more > 0 ? more : 0}
            />
          </li>
        ))}
      </ul>

      {open !== null && <Lightbox photos={photos} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </section>
  )
}

function Tile({ photo, onOpen, className = '', more = 0 }) {
  const cap = caption(photo)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${photo.alt}${cap ? ` — ${cap}` : ''}. Open full screen${more ? `, ${more} more photos` : ''}`}
      className={`group relative block w-full overflow-hidden rounded-[28px] bg-block shadow-[var(--block-edge)] ${className}`}
    >
      <img src={photo.src} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none" />
      {cap && !more && (
        <span className="hand absolute bottom-3 left-3 rotate-[-3deg] rounded-xl bg-bg/90 px-3 py-0.5 text-[1.35rem] text-coffee">
          {cap}
        </span>
      )}
      {more > 0 && (
        <span className="absolute inset-0 grid place-items-center bg-[#003D30]/70 text-[2rem] font-black text-[#DDF870]">+{more} more</span>
      )}
    </button>
  )
}

function Lightbox({ photos, index, onIndex, onClose }) {
  const closeRef = useRef(null)
  const touchX = useRef(null)
  const p = photos[index]
  const go = useCallback((d) => onIndex((index + d + photos.length) % photos.length), [index, photos.length, onIndex])

  useEffect(() => {
    const before = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => { document.body.style.overflow = overflow; before?.focus?.() }
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'Tab') { // keep focus inside
        const els = [...document.querySelectorAll('[data-lightbox] button')]
        const i = els.indexOf(document.activeElement)
        if (e.shiftKey && i <= 0) { e.preventDefault(); els[els.length - 1].focus() }
        else if (!e.shiftKey && i === els.length - 1) { e.preventDefault(); els[0].focus() }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, onClose])

  const cap = caption(p)
  const btn = 'grid h-12 w-12 place-items-center rounded-full bg-[#DDF870] text-[#003D30] text-xl font-black transition hover:scale-105'
  return (
    <div
      data-lightbox
      role="dialog"
      aria-modal="true"
      aria-label="Session photos"
      className="fixed inset-0 z-50 flex flex-col bg-[#06100C] p-4 sm:p-8"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - (touchX.current ?? 0)
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
      }}
    >
      <div className="flex items-center justify-between text-[#EAFEF6]">
        <p className="text-sm font-bold tabular-nums" aria-live="polite">{index + 1} / {photos.length}</p>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className={btn}>✕</button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center gap-3 py-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
        {photos.length > 1 && <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={`${btn} hidden shrink-0 sm:grid`}>←</button>}
        <img src={p.src} alt={p.alt} className="max-h-full min-w-0 max-w-full rounded-[20px] object-contain" />
        {photos.length > 1 && <button type="button" onClick={() => go(1)} aria-label="Next photo" className={`${btn} hidden shrink-0 sm:grid`}>→</button>}
      </div>
      <div className="flex items-center justify-between gap-4">
        {photos.length > 1 ? <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={`${btn} sm:invisible`}>←</button> : <span />}
        {cap ? <p className="hand text-center text-[1.6rem] text-[#E3B07E]">{cap}</p> : <span />}
        {photos.length > 1 ? <button type="button" onClick={() => go(1)} aria-label="Next photo" className={`${btn} sm:invisible`}>→</button> : <span />}
      </div>
    </div>
  )
}
