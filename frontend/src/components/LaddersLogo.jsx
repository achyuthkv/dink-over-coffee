import { useEffect } from 'react'

// Playladder: the tool pickleball groups use to run their ladders
// (docs/brand/README.md, "Playladder"). Born at Dink Over Coffee, its first club.
//
// The mark is a forest tile with three rising rungs (mint, green, lime):
// climbing the standings. The rungs are the rounded capsules from the
// Dink Over Coffee mark. Fixed art, so raw hex is allowed here. In dark
// mode the tile takes the dark block colour with the mint edge, like every
// block panel.
export function LaddersMark({ className = 'h-8 w-8', onBlock = false }) {
  return (
    <svg viewBox="0 0 48 48" className={`shrink-0 ${className}`} role="img" aria-label="Playladder">
      <rect x="0.75" y="0.75" width="46.5" height="46.5" rx="13"
        className={onBlock ? 'fill-[#12352B] stroke-[#A8EDD0]/40' : 'fill-[#003D30] stroke-transparent dark:fill-[#12352B] dark:stroke-[#A8EDD0]/40'}
        strokeWidth="1.5" />
      <rect x="11" y="27" width="7" height="11" rx="3.5" fill="#A8EDD0" />
      <rect x="20.5" y="19" width="7" height="19" rx="3.5" fill="#00B08A" />
      <rect x="30" y="10" width="7" height="28" rx="3.5" fill="#DDF870" />
    </svg>
  )
}

// The lockup: the mark and "Playladder". It stands on its own: the company
// behind it (Daari Tech & Lifestyle LLP) is a legal line, not part of the logo.
//   size      'xs' (beside a club name), 'sm' (headers), 'md' (footers), 'lg' (the product hero)
//   onBlock   on a forest block panel: cream type
export default function LaddersLogo({ size = 'sm', onBlock = false, className = '' }) {
  const s = {
    xs: { mark: 'h-7 w-7', word: 'text-[16px]', gap: 'gap-2' },
    sm: { mark: 'h-8 w-8', word: 'text-[19px]', gap: 'gap-2.5' },
    md: { mark: 'h-10 w-10', word: 'text-[23px]', gap: 'gap-3' },
    lg: { mark: 'h-14 w-14 sm:h-16 sm:w-16', word: 'text-[2.1rem] sm:text-[2.5rem]', gap: 'gap-3.5 sm:gap-4' }
  }[size]
  return (
    <span className={`inline-flex min-w-0 items-center ${s.gap} ${className}`}>
      <LaddersMark className={s.mark} onBlock={onBlock} />
      <span className={`min-w-0 font-black leading-none tracking-[-0.03em] ${s.word} ${onBlock ? 'text-on-block' : 'text-primary'}`}>Playladder</span>
    </span>
  )
}


// Playladder pages (host app, club pages, join and score links, the product
// page) show the Playladder mark in the browser tab instead of the Dink Over
// Coffee one, and put back the site icon when you leave. They also take the
// Playladder theme (`.pl` on <html>, see index.css), which playladder.in
// sets before first paint.
export function useLaddersTab(title) {
  useEffect(() => {
    const link = document.querySelector('link[rel="icon"]')
    const before = link?.getAttribute('href')
    link?.setAttribute('href', '/ladders-mark.svg')
    const root = document.documentElement
    const hadTheme = root.classList.contains('pl')
    root.classList.add('pl')
    return () => {
      if (link && before) link.setAttribute('href', before)
      if (!hadTheme) root.classList.remove('pl')
    }
  }, [])
  useEffect(() => { if (title) document.title = title }, [title])
}
