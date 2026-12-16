import { useEffect } from 'react'

// Playladder: the tool other groups use to run their ladders, an endorsed
// product of Dink Over Coffee (docs/brand/README.md, "Playladder").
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

// The lockup: mark, "Playladder", and the "by Dink Over Coffee" endorsement.
//   size      'xs' (beside a club name), 'sm' (headers), 'md' (footers), 'lg' (the product hero)
//   onBlock   on a forest block panel: cream type, mint endorsement
//   endorse   false drops the endorsement line (tight spaces only)
export default function LaddersLogo({ size = 'sm', onBlock = false, endorse = true, className = '' }) {
  const s = {
    xs: { mark: 'h-7 w-7', word: 'text-[15px]', by: 'text-[11px]', gap: 'gap-2' },
    sm: { mark: 'h-8 w-8', word: 'text-[17px]', by: 'text-[11px]', gap: 'gap-2.5' },
    md: { mark: 'h-10 w-10', word: 'text-xl', by: 'text-xs', gap: 'gap-3' },
    lg: { mark: 'h-14 w-14 sm:h-16 sm:w-16', word: 'text-[1.9rem] sm:text-[2.25rem]', by: 'text-[13px] sm:text-sm', gap: 'gap-3.5 sm:gap-4' }
  }[size]
  return (
    <span className={`inline-flex min-w-0 items-center ${s.gap} ${className}`}>
      <LaddersMark className={s.mark} onBlock={onBlock} />
      <span className="min-w-0 text-left leading-none">
        <span className={`block font-black tracking-[-0.03em] ${s.word} ${onBlock ? 'text-on-block' : 'text-primary'}`}>Playladder</span>
        {endorse && (
          <span className={`mt-1 block truncate font-semibold ${s.by} ${onBlock ? 'text-[#A8EDD0]' : 'text-muted'}`}>by Dink Over Coffee</span>
        )}
      </span>
    </span>
  )
}


// Playladder pages (host app, club pages, join and score links, the product
// page) show the Playladder mark in the browser tab instead of the Dink Over
// Coffee one, and put back the site icon when you leave.
export function useLaddersTab(title) {
  useEffect(() => {
    const link = document.querySelector('link[rel="icon"]')
    const before = link?.getAttribute('href')
    link?.setAttribute('href', '/ladders-mark.svg')
    return () => { if (link && before) link.setAttribute('href', before) }
  }, [])
  useEffect(() => { if (title) document.title = title }, [title])
}
