import { lazy, Suspense, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { supabase } from '../../supabase.js'
import { pageForPath, pickActive, shouldShowOn, presetFor, newCelebration } from '../../lib/celebrations.js'

// Shows the live holiday theme (if any) on public pages. Visitors can only
// read enabled rows (RLS), so this asks for those, picks the one whose window
// covers now, and only then loads the effects code. Switching a theme on or
// off in /admin reaches open pages within REFRESH_MS, or when the tab is
// next focused.
//
// Preview: /?celebration=<key> shows that theme on any page, whether or not
// it's switched on. Disabled themes are readable only by signed-in
// organizers, so for everyone else the link just shows the live theme.
// In development, ?celebration_demo=<preset key> renders a preset straight
// from code, no database needed.
const CelebrationEffects = lazy(() => import('./CelebrationEffects.jsx'))
const REFRESH_MS = 2 * 60 * 1000

export default function CelebrationLayer() {
  const { pathname, search } = useLocation()
  const previewKey = new URLSearchParams(search).get('celebration')
  const [rows, setRows] = useState([])
  const [now, setNow] = useState(() => new Date())
  const bottomOffset = useBottomObstruction()

  useEffect(() => {
    let cancelled = false
    async function load() {
      const query = previewKey
        ? supabase.from('site_celebrations').select('*').eq('key', previewKey)
        : supabase.from('site_celebrations').select('*').eq('enabled', true)
      const { data, error } = await query
      // A missing table (migration not applied yet) or a network blip just
      // means no theme; never break the page over decoration.
      if (!cancelled && !error) setRows(data || [])
      if (!cancelled) setNow(new Date())
    }
    load()
    const timer = setInterval(load, REFRESH_MS)
    const onFocus = () => { if (!document.hidden) load() }
    document.addEventListener('visibilitychange', onFocus)
    return () => { cancelled = true; clearInterval(timer); document.removeEventListener('visibilitychange', onFocus) }
  }, [previewKey])

  const page = pageForPath(pathname)
  const demoKey = import.meta.env.DEV ? new URLSearchParams(search).get('celebration_demo') : null
  const demo = demoKey && presetFor(demoKey) ? { ...newCelebration(presetFor(demoKey)), enabled: true, updated_at: 'demo' } : null
  const preview = demo || (previewKey ? rows.find(r => r.key === previewKey) : null)
  const active = preview || pickActive(rows, now)
  if (!active || (!preview && !shouldShowOn(active, page))) return null

  return (
    <Suspense fallback={null}>
      <CelebrationEffects key={`${active.key}:${active.updated_at}`} celebration={active} bottomOffset={bottomOffset} preview={!!preview} />
    </Suspense>
  )
}

// Height of anything pinned to the bottom of the screen that the wish card
// and diyas should sit above, such as Home's sticky "Book" bar on phones.
// Such elements carry data-celebration-avoid; the bar comes and goes (only
// while a session has spots) and is hidden on wide screens, so measure
// rather than assume.
function useBottomObstruction() {
  const [offset, setOffset] = useState(0)
  useEffect(() => {
    function measure() {
      let max = 0
      for (const el of document.querySelectorAll('[data-celebration-avoid]')) {
        const r = el.getBoundingClientRect()
        if (r.height > 0 && r.bottom >= window.innerHeight - 2) max = Math.max(max, window.innerHeight - r.top)
      }
      setOffset(Math.round(max))
    }
    measure()
    const observer = new MutationObserver(measure)
    observer.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', measure)
    return () => { observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [])
  return offset
}
