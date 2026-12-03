import { SUPPORT_PHONE } from '../api.js'

// Readable text on a brand colour: dark on light brands, white on dark ones
// (WCAG relative luminance).
function textOn(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16)
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
  return L > 0.18 ? '#111111' : '#ffffff'
}

// Brand mark: the partner's logo when we have one, otherwise a typographic
// tile in their colour so the grid still looks deliberate.
export function PartnerTile({ partner, size = 'md' }) {
  const box = size === 'sm' ? 'h-16 text-sm' : 'h-24 text-lg'
  if (partner.logo) {
    const bg = partner.logoBg || '#ffffff'
    // Logos sit on a fixed light (or brand) background in both themes, since
    // most are dark artwork on transparent.
    return (
      <div
        className={`${box} w-full rounded-2xl border border-border flex items-center justify-center gap-3 ${size === 'sm' ? 'px-3 py-2.5' : 'px-5 py-4'}`}
        style={{ backgroundColor: bg }}
      >
        <img
          src={partner.logo}
          alt={partner.logoMark ? '' : `${partner.name} logo`}
          className={`object-contain ${partner.logoMark ? 'h-full w-auto' : 'max-h-full max-w-[80%]'}`}
          loading="lazy"
        />
        {partner.logoMark && (
          <span className="font-extrabold tracking-tight leading-tight" style={{ color: textOn(bg) }}>{partner.name}</span>
        )}
      </div>
    )
  }
  return (
    <div
      className={`${box} w-full rounded-2xl flex items-center justify-center px-3 font-extrabold tracking-tight text-center leading-tight`}
      style={{ backgroundColor: partner.color, color: textOn(partner.color) }}
      aria-hidden="true"
    >
      {partner.name}
    </div>
  )
}

// Members get codes from the organizers, so codes never sit on a public page.
export function claimLink(partner) {
  const text = `Hi! I'm a Dink Over Coffee member — could I get the ${partner.name} discount code?`
  const digits = SUPPORT_PHONE.replace(/\D/g, '')
  if (digits) return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${encodeURIComponent(text)}`
  return `mailto:connect@dinkovercoffee.com?subject=${encodeURIComponent(`${partner.name} member code`)}&body=${encodeURIComponent(text)}`
}
