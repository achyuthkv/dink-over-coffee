import { Link } from 'react-router-dom'
import { DEEP, LIME, Wave, Icon } from './shared.jsx'

const WRAP = 'px-6 md:px-12 lg:px-20 max-w-7xl mx-auto w-full'

// ── Why players keep coming back: bold headline + icon row ──────────────
const BENEFITS = [
  { icon: 'users', title: 'No partner needed', desc: 'Show up solo. We mix groups and rotate partners every game.' },
  { icon: 'levels', title: 'All levels welcome', desc: 'Beginners get their own court; regulars get competitive rallies.' },
  { icon: 'calendar', title: 'Every single week', desc: 'Weekday evenings and weekend mornings. Make it a habit.' },
  { icon: 'coffee', title: 'Coffee after', desc: 'The game ends, the conversation doesn’t. Stay for a cup.' },
]

export function Benefits() {
  return (
    <section aria-labelledby="benefits-heading" className={`${WRAP} py-14 md:py-20`}>
      <h2 id="benefits-heading" className="text-center text-primary font-extrabold tracking-tight leading-[1.05] text-[clamp(1.8rem,5vw,3rem)] max-w-3xl mx-auto">
        Pickleball that feels like{' '}
        <span className="relative whitespace-nowrap">
          <span className="relative z-10">your crew</span>
          <span className="absolute inset-x-0 bottom-[0.08em] h-[0.38em] rounded-sm dark:opacity-35" style={{ backgroundColor: LIME }} aria-hidden="true" />
        </span>
        , not a booking.
      </h2>
      <ul className="mt-10 md:mt-14 grid grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-9 md:gap-x-10">
        {BENEFITS.map(b => (
          <li key={b.title} className="text-center">
            <span className="mx-auto w-16 h-16 md:w-20 md:h-20 rounded-full grid place-items-center border-2" style={{ borderColor: DEEP, backgroundColor: `${LIME}33` }}>
              <Icon name={b.icon} size={30} className="text-primary" />
            </span>
            <p className="mt-4 text-primary text-sm md:text-base font-bold">{b.title}</p>
            <p className="mt-1 text-muted text-xs md:text-sm leading-relaxed max-w-[15rem] mx-auto">{b.desc}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

// ── How a session works: full-bleed deep-green band ─────────────────────
const STEPS = [
  { icon: 'phone', title: 'Book online', desc: 'Pick a session, pay, done. Takes a minute.' },
  { icon: 'walk', title: 'Show up solo', desc: 'Warm-up and drills for the first 15 minutes.' },
  { icon: 'shuffle', title: 'Rotate partners', desc: 'New partner every game. Play with everyone.' },
  { icon: 'coffee', title: 'Stay for coffee', desc: 'Where the “same time next week?” happens.' },
]

export function HowItWorksBand() {
  return (
    <section aria-labelledby="how-heading" className="relative">
      <Wave color={DEEP} />
      <div style={{ backgroundColor: DEEP }} className="text-white">
        <div className={`${WRAP} py-12 md:py-16`}>
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-10">
            <h2 id="how-heading" className="font-extrabold tracking-tight leading-[1.05] text-[clamp(1.8rem,5vw,3rem)]">
              How a session <span style={{ color: LIME }}>works</span>
            </h2>
            <p className="text-white/70 text-sm md:text-base max-w-sm">Two hours of rallies, new partners every game, zero awkwardness.</p>
          </div>
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-3xl bg-white/[0.06] border border-white/10 p-5 md:p-6">
                <div className="flex items-center justify-between">
                  <span className="text-4xl md:text-5xl font-extrabold leading-none" style={{ color: LIME }}>{String(i + 1).padStart(2, '0')}</span>
                  <Icon name={s.icon} size={26} className="text-white/70" />
                </div>
                <p className="mt-5 text-lg font-bold">{s.title}</p>
                <p className="mt-1 text-white/70 text-sm leading-relaxed">{s.desc}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 flex flex-col sm:flex-row gap-3">
            <Link to="/events" className="inline-flex items-center justify-center rounded-full px-8 py-4 text-sm font-bold active:scale-[.98] transition" style={{ backgroundColor: LIME, color: DEEP }}>
              Book your first session
            </Link>
          </div>
        </div>
      </div>
      <Wave color={DEEP} flip />
    </section>
  )
}

// ── Numbers ──────────────────────────────────────────────────────────────
// Weeks are counted live from the first week (same start date the old
// streak chart used). The others come from the bookings database
// (website era only, so they're floors) -- refresh occasionally.
const STREAK_START = new Date('2025-03-22T00:00:00+05:30')
const STATIC_STATS = [
  { value: '185+', label: 'players have joined us' },
  { value: '840+', label: 'spots booked online' },
  { value: '4', label: 'tournaments hosted' },
]

export function StatsBand() {
  const weeks = Math.max(1, Math.ceil((Date.now() - STREAK_START.getTime()) / (7 * 24 * 3600 * 1000)))
  const stats = [{ value: String(weeks), label: 'weeks in a row, never missed one' }, ...STATIC_STATS]
  return (
    <section aria-label="Dink Over Coffee in numbers" className={`${WRAP} py-12 md:py-16`}>
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s, i) => (
          <div key={s.label} className={`rounded-3xl p-5 md:p-7 ${i === 0 ? 'text-white' : 'bg-surface-alt border border-border'}`} style={i === 0 ? { backgroundColor: DEEP } : undefined}>
            <dt className="sr-only">{s.label}</dt>
            <dd>
              <span className="block font-extrabold tracking-tight leading-none text-[clamp(2.4rem,6vw,3.6rem)]" style={i === 0 ? { color: LIME } : undefined}>
                <span className={i === 0 ? '' : 'text-primary'}>{s.value}</span>
              </span>
              <span className={`block mt-2 text-sm ${i === 0 ? 'text-white/75' : 'text-muted'}`}>{s.label}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
