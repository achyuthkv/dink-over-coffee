// Holiday themes for the public site: the effects on offer, colour palettes,
// and a preset for each festival through the Indian year. Organizers switch
// them on from /admin (Holiday themes); rows live in `site_celebrations`
// (supabase/migrations/0026_site_celebrations.sql).

// Moving effects draw on one canvas; `static` ones are fixed decorations that
// also show (without animation) to people who prefer reduced motion.
export const EFFECTS = [
  { id: 'glitter', label: 'Falling glitter', kind: 'motion' },
  { id: 'confetti', label: 'Confetti', kind: 'motion' },
  { id: 'fireworks', label: 'Fireworks', kind: 'motion' },
  { id: 'petals', label: 'Flower petals', kind: 'motion' },
  { id: 'colours', label: 'Holi colour bursts', kind: 'motion' },
  { id: 'kites', label: 'Kites', kind: 'motion' },
  { id: 'lanterns', label: 'Sky lanterns', kind: 'motion' },
  { id: 'snow', label: 'Snowfall', kind: 'motion' },
  { id: 'stars', label: 'Twinkling stars', kind: 'motion' },
  { id: 'toran', label: 'Toran garland (top edge)', kind: 'static' },
  { id: 'diyas', label: 'Diyas (bottom corners)', kind: 'static' },
  { id: 'moon', label: 'Crescent moon', kind: 'static' },
  { id: 'ribbon', label: 'Colour band (top edge)', kind: 'static' }
]
export const EFFECT_IDS = EFFECTS.map(e => e.id)

// Fixed festival colours, as in brand art: these are drawn on the effects
// canvas, never used for text.
export const PALETTES = {
  gold: { label: 'Festive gold', colors: ['#FFD166', '#F4A261', '#FFE8A3', '#FFFFFF', '#E9C46A'] },
  tricolour: { label: 'Tricolour', colors: ['#FF9933', '#FFFFFF', '#138808', '#000080'] },
  holi: { label: 'Holi rainbow', colors: ['#FF3E9A', '#FFD60A', '#00C2FF', '#7CFC00', '#FF7A00', '#9D4EDD'] },
  kannada: { label: 'Kannada red & yellow', colors: ['#E31B23', '#FFD400'] },
  marigold: { label: 'Marigold & leaf', colors: ['#FF9F1C', '#FFBF69', '#E85D04', '#FFD60A', '#2D6A4F'] },
  eid: { label: 'Eid green & gold', colors: ['#F2C14E', '#FFFFFF', '#2A9D8F', '#E9F5DB'] },
  christmas: { label: 'Christmas', colors: ['#E63946', '#FFFFFF', '#2A9D8F', '#FFD166'] },
  brand: { label: 'Dink Over Coffee', colors: ['#DDF870', '#A8EDD0', '#003D30', '#7A4B2A', '#FFFFFF'] }
}

export const INTENSITIES = [
  { id: 'low', label: 'Gentle', scale: 0.5 },
  { id: 'medium', label: 'Lively', scale: 1 },
  { id: 'high', label: 'Grand', scale: 1.7 }
]

export const RUN_FOR = [
  { value: 0, label: 'Keep running' },
  { value: 10, label: 'First 10 seconds' },
  { value: 30, label: 'First 30 seconds' },
  { value: 60, label: 'First minute' }
]

// Booking, scoring and payment stay calm (docs/design-principles.md), so
// `events` is offered but off by default. Admin, host, score and join pages
// never show effects.
export const PAGES = [
  { id: 'home', label: 'Home' },
  { id: 'shop', label: 'Shop' },
  { id: 'fame', label: 'Wall of fame' },
  { id: 'live', label: 'Live scores' },
  { id: 'clubs', label: 'Clubs' },
  { id: 'events', label: 'Booking' }
]
const DEFAULT_PAGES = ['home', 'shop', 'fame']

export function pageForPath(pathname) {
  if (pathname === '/') return 'home'
  if (pathname.startsWith('/events')) return 'events'
  if (pathname.startsWith('/shop')) return 'shop'
  if (pathname.startsWith('/live')) return 'live'
  if (pathname.startsWith('/fame')) return 'fame'
  if (pathname.startsWith('/clubs') || pathname.startsWith('/c/')) return 'clubs'
  return null
}

const SIGNOFF = 'Team Dink Over Coffee'

// `fixed` festivals fall on the same date every year (month is 1-12), so the
// admin page can offer a one-tap window. The rest follow lunar or regional
// calendars and move every year: `when` says roughly when, and the organizer
// sets the dates.
export const PRESETS = [
  { key: 'new-year', name: 'New Year', when: '1 January', fixed: { month: 1, day: 1, before: 1, after: 1 },
    effects: ['fireworks', 'confetti', 'glitter'], palette: 'gold',
    title: 'Happy New Year!', message: 'Here\'s to more rallies, more dinks and more coffee in the year ahead. See you on court!' },
  { key: 'sankranti', name: 'Makar Sankranti · Pongal · Lohri', when: '13–15 January', fixed: { month: 1, day: 14, before: 1, after: 1 },
    effects: ['kites', 'glitter'], palette: 'marigold',
    title: 'Happy Sankranti!', message: 'Ellu bella thindu olle maathaadi. May your year soar like a kite, and your drives fly as true.' },
  { key: 'republic-day', name: 'Republic Day', when: '26 January', fixed: { month: 1, day: 26, before: 0, after: 0 },
    effects: ['confetti', 'ribbon'], palette: 'tricolour',
    title: 'Happy Republic Day!', message: 'Proud to play, proud to belong. Jai Hind!' },
  { key: 'holi', name: 'Holi', when: 'February or March (Phalguna full moon)',
    effects: ['colours', 'confetti'], palette: 'holi',
    title: 'Happy Holi!', message: 'Bura na mano, Holi hai! Play safe, play with colour, and save some energy for court.' },
  { key: 'ugadi', name: 'Ugadi · Gudi Padwa', when: 'March or April (Chaitra new year)',
    effects: ['toran', 'petals'], palette: 'marigold',
    title: 'Ugadi habbada shubhashayagalu!', message: 'Bevu-bella for the year ahead: a little bitter, a lot sweet, and plenty of wins.' },
  { key: 'eid-ul-fitr', name: 'Eid al-Fitr', when: 'Moves about 11 days earlier each year (end of Ramadan)',
    effects: ['moon', 'stars', 'lanterns'], palette: 'eid',
    title: 'Eid Mubarak!', message: 'Wishing you and your family joy, peace and a table full of sheer khurma.' },
  { key: 'new-year-april', name: 'Baisakhi · Vishu · Puthandu', when: '13–14 April', fixed: { month: 4, day: 14, before: 1, after: 0 },
    effects: ['petals', 'glitter'], palette: 'gold',
    title: 'Happy harvest new year!', message: 'Baisakhi, Vishu, Puthandu or Bohag Bihu: may the new year bring a bumper harvest of good games.' },
  { key: 'eid-ul-adha', name: 'Eid al-Adha (Bakrid)', when: 'Moves about 11 days earlier each year',
    effects: ['moon', 'stars'], palette: 'eid',
    title: 'Eid al-Adha Mubarak!', message: 'Wishing you blessings, togetherness and generosity this Bakrid.' },
  { key: 'independence-day', name: 'Independence Day', when: '15 August', fixed: { month: 8, day: 15, before: 0, after: 0 },
    effects: ['kites', 'confetti', 'ribbon'], palette: 'tricolour',
    title: 'Happy Independence Day!', message: 'Free to dream, free to play. Jai Hind!' },
  { key: 'raksha-bandhan', name: 'Raksha Bandhan', when: 'August (Shravana full moon)',
    effects: ['glitter', 'petals'], palette: 'gold',
    title: 'Happy Raksha Bandhan!', message: 'To the partners who always have our back, on court and off.' },
  { key: 'onam', name: 'Onam', when: 'August or September (Thiruvonam)',
    effects: ['petals'], palette: 'marigold',
    title: 'Happy Onam!', message: 'May your pookalam be bright and your sadhya even better. Onashamsakal!' },
  { key: 'ganesh-chaturthi', name: 'Gowri Ganesha · Ganesh Chaturthi', when: 'August or September',
    effects: ['toran', 'petals'], palette: 'marigold',
    title: 'Happy Ganesha Chaturthi!', message: 'May Ganapati clear every obstacle, on court and in life. Ganapati Bappa Morya!' },
  { key: 'dasara', name: 'Navaratri · Dasara', when: 'September or October',
    effects: ['toran', 'glitter', 'petals'], palette: 'gold',
    title: 'Happy Dasara!', message: 'Nadahabba wishes from all of us. May good always win the point.' },
  { key: 'diwali', name: 'Deepavali', when: 'October or November (Kartika new moon)',
    effects: ['diyas', 'fireworks', 'lanterns', 'glitter'], palette: 'gold',
    title: 'Happy Deepavali!', message: 'May the festival of lights bring you joy, prosperity and many sweet shots.' },
  { key: 'rajyotsava', name: 'Kannada Rajyotsava', when: '1 November', fixed: { month: 11, day: 1, before: 0, after: 0 },
    effects: ['confetti', 'ribbon'], palette: 'kannada',
    title: 'Kannada Rajyotsavada shubhashayagalu!', message: 'Siri gannadam gelge! Proud to play in Namma Bengaluru.' },
  { key: 'guru-nanak-jayanti', name: 'Guru Nanak Jayanti', when: 'November (Kartika full moon)',
    effects: ['diyas', 'glitter'], palette: 'gold',
    title: 'Happy Gurpurab!', message: 'Wishing you light, kindness and seva on Guru Nanak Jayanti.' },
  { key: 'christmas', name: 'Christmas', when: '25 December', fixed: { month: 12, day: 25, before: 1, after: 1 },
    effects: ['snow', 'stars', 'glitter'], palette: 'christmas',
    title: 'Merry Christmas!', message: 'Wishing you a season of warmth, cake and good company.' }
].map(p => ({ intensity: 'medium', run_for: 0, pages: DEFAULT_PAGES, show_message: true, signoff: SIGNOFF, ...p }))

export const presetFor = (key) => PRESETS.find(p => p.key === key) || null

// The row an organizer starts from when switching a preset on for the first
// time, or adding a custom celebration.
export function newCelebration(preset) {
  const p = preset || { key: `custom-${Date.now().toString(36)}`, name: 'Custom celebration', effects: ['glitter'], palette: 'brand', intensity: 'medium', run_for: 0, pages: DEFAULT_PAGES, show_message: true, signoff: SIGNOFF, title: '', message: '' }
  return {
    key: p.key, name: p.name, enabled: false, starts_at: null, ends_at: null,
    effects: [...p.effects], palette: p.palette, intensity: p.intensity, run_for: p.run_for,
    pages: [...p.pages], show_message: p.show_message, title: p.title, message: p.message, signoff: p.signoff
  }
}

// The next window for a fixed-date festival, from 00:00 `before` days ahead
// to 23:59 `after` days later, in the viewer's local time (IST for
// organizers). Today counts while its window is still running.
export function nextFixedWindow(fixed, now = new Date()) {
  for (const year of [now.getFullYear(), now.getFullYear() + 1]) {
    const start = new Date(year, fixed.month - 1, fixed.day - fixed.before, 0, 0, 0)
    const end = new Date(year, fixed.month - 1, fixed.day + fixed.after, 23, 59, 0)
    if (end > now) return { starts_at: start.toISOString(), ends_at: end.toISOString() }
  }
  return null
}

export function isLive(row, now = new Date()) {
  if (!row?.enabled) return false
  if (row.starts_at && new Date(row.starts_at) > now) return false
  if (row.ends_at && new Date(row.ends_at) < now) return false
  return true
}

export function status(row, now = new Date()) {
  if (!row || !row.enabled) return 'off'
  if (row.ends_at && new Date(row.ends_at) < now) return 'ended'
  if (row.starts_at && new Date(row.starts_at) > now) return 'scheduled'
  return 'live'
}

// The celebration to show now: enabled and inside its window. If several
// overlap, the most recently started wins (an open-ended one counts as
// starting when it was last saved).
export function pickActive(rows, now = new Date()) {
  const started = (r) => new Date(r.starts_at || r.updated_at || 0).getTime()
  return (rows || []).filter(r => isLive(r, now)).sort((a, b) => started(b) - started(a))[0] || null
}

export function shouldShowOn(row, page) {
  return !!row && !!page && (row.pages || []).includes(page)
}
