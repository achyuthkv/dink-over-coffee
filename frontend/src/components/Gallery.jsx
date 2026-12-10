import { GALLERY } from '../data/gallery.js'
import { WHATSAPP_URL } from './brand.jsx'

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function caption(p) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(p.date || '') ? new Date(p.date + 'T00:00:00') : null
  const when = d ? `${DOW[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}` : ''
  return [when, p.place].filter(Boolean).join(' · ')
}

// On wide screens: the first five, one big and four small. On phones: a
// swipeable row of all of them. Photos are just photos: no click, no zoom.
export default function Gallery({ photos = GALLERY }) {
  if (!photos.length) return null
  const shown = photos.slice(0, 5)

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
        {photos.map(p => (
          <li key={p.src} className="w-[82%] shrink-0 snap-center">
            <Tile photo={p} className="aspect-[4/3]" />
          </li>
        ))}
      </ul>

      {/* Wider screens: mosaic */}
      <ul className="mt-6 hidden auto-rows-[180px] grid-cols-4 gap-4 sm:grid lg:auto-rows-[220px]">
        {shown.map((p, i) => (
          <li key={p.src} className={i === 0 ? 'col-span-2 row-span-2' : ''}>
            <Tile photo={p} className="h-full" />
          </li>
        ))}
      </ul>
    </section>
  )
}

function Tile({ photo, className = '' }) {
  const cap = caption(photo)
  return (
    <figure className={`relative m-0 overflow-hidden rounded-[28px] bg-block shadow-[var(--block-edge)] ${className}`}>
      <img src={photo.src} alt={photo.alt} loading="lazy" decoding="async" draggable="false"
        style={photo.pos ? { objectPosition: photo.pos } : undefined}
        className="h-full w-full select-none object-cover" />
      {cap && (
        <figcaption className="hand absolute bottom-3 left-3 rotate-[-3deg] rounded-xl bg-bg/90 px-3 py-0.5 text-[1.35rem] text-coffee">
          {cap}
        </figcaption>
      )}
    </figure>
  )
}
