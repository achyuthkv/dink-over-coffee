// Fixed brand colours for the colour-blocked landing sections. These stay
// the same in light and dark mode (the theme tokens invert in dark mode,
// which would wash the bands out).
export const DEEP = '#003D30'
export const LIME = '#B6FF49'

// Soft wave edge for the top/bottom of a full-bleed colour band.
// `flip` turns it upside down for the band's bottom edge.
export function Wave({ color = DEEP, flip = false, className = '' }) {
  return (
    <svg
      className={`block w-full h-6 md:h-10 ${flip ? 'rotate-180' : ''} ${className}`}
      viewBox="0 0 1440 48" preserveAspectRatio="none" aria-hidden="true"
    >
      <path fill={color} d="M0 48V24c120-16 240-24 360-16s240 32 360 32 240-24 360-32 240 0 360 16v24z" />
    </svg>
  )
}

// Small line icons used across the landing sections (24px grid, currentColor).
const ICONS = {
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  levels: <><line x1="6" y1="20" x2="6" y2="14" /><line x1="12" y1="20" x2="12" y2="9" /><line x1="18" y1="20" x2="18" y2="4" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /><path d="m9 16 2 2 4-4" /></>,
  coffee: <><path d="M17 8h1a4 4 0 0 1 0 8h-1" /><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z" /><line x1="6" y1="2" x2="6" y2="4" /><line x1="10" y1="2" x2="10" y2="4" /><line x1="14" y1="2" x2="14" y2="4" /></>,
  phone: <><rect x="6" y="2" width="12" height="20" rx="2" /><line x1="11" y1="18" x2="13" y2="18" /></>,
  walk: <><circle cx="13" cy="4" r="2" /><path d="m9 20 3-6 3 2v6" /><path d="M7 12l3-4 4 1 3 3" /></>,
  shuffle: <><polyline points="16 3 21 3 21 8" /><line x1="4" y1="20" x2="21" y2="3" /><polyline points="21 16 21 21 16 21" /><line x1="15" y1="15" x2="21" y2="21" /><line x1="4" y1="4" x2="9" y2="9" /></>,
  sparkle: <><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8" /></>,
}

export function Icon({ name, size = 24, className = '' }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
      className={className} aria-hidden="true">
      {ICONS[name]}
    </svg>
  )
}
