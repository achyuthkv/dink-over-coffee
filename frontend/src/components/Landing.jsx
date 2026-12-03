import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { api } from '../api.js'
import ThemeToggle from './ThemeToggle.jsx'
import Logo from './Logo.jsx'
import NavTabs from './NavTabs.jsx'
import { PartnerTile } from './PartnerTile.jsx'
import { PARTNERS } from '../data/partners.js'
import { Benefits, HowItWorksBand, StatsBand } from './landing/Sections.jsx'
import { DEEP, LIME } from './landing/shared.jsx'

function fmtDate(d) {
  if (!d) return ''
  const dt = new Date(d + 'T00:00:00')
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${days[dt.getDay()]}, ${dt.getDate()} ${months[dt.getMonth()]}`
}

// When no session is open for booking, the hero shows the usual weekly
// rhythm instead of an empty column. Update if the schedule changes.
const WEEKLY_RHYTHM = [
  { day: 'Tue', when: 'Evening', time: '7–9pm' },
  { day: 'Thu', when: 'Evening', time: '8–10pm' },
  { day: 'Sun', when: 'Morning', time: '7–9am' },
]

const COMMUNITY_URL = 'https://chat.whatsapp.com/CxCddkzBtqc2uARp4tcPDy?s=cl&p=i&mlu=3'

export default function Landing() {
  const [sessions, setSessions] = useState([])

  useEffect(() => {
    api.listSessions().then(({ sessions }) => {
      if (sessions?.length) setSessions(sessions)
    }).catch(() => {})
  }, [])

  return (
    <div className="min-h-screen bg-bg flex flex-col overflow-x-hidden">

      {/* Hero with aurora orbs */}
      <div className="aurora relative">
        <div className="mesh-blob mesh-blob-1" />
        <div className="mesh-blob mesh-blob-2" />
        <div className="mesh-blob mesh-blob-3" />

        {/* Nav — wraps to a second row on narrow screens instead of
            overflowing horizontally: logo + toggle stay on row 1, the tab
            pill (the widest element) drops to its own centered row 2. */}
        <nav className="relative z-20 px-6 md:px-12 lg:px-20 max-w-7xl mx-auto w-full pt-[calc(env(safe-area-inset-top)+1.5rem)] flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="order-1 flex items-center gap-2.5">
            <Logo className="h-12 w-auto" />
          </Link>
          <div className="order-2 sm:order-3 flex items-center gap-2.5">
            <a href="https://www.instagram.com/dinkovercoffee" target="_blank" rel="noopener noreferrer" className="hidden sm:flex w-9 h-9 items-center justify-center rounded-full border border-border/40 text-muted hover:text-primary hover:border-border transition" title="Instagram">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
            </a>
            <ThemeToggle />
          </div>
          <div className="order-3 sm:order-2 w-full sm:w-auto flex justify-center">
            <NavTabs />
          </div>
        </nav>

        {/* Hero content */}
        <section className="relative z-10 px-6 md:px-12 lg:px-20 max-w-7xl mx-auto w-full pt-12 pb-12 md:pt-20 md:pb-16 lg:pt-24 lg:pb-20 flex flex-col lg:flex-row lg:items-center lg:gap-20">
          <div className="flex-1">
            <span className="inline-flex items-center gap-1.5 -rotate-3 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-sm mb-5" style={{ backgroundColor: LIME, color: DEEP }}>
              ☕ Coffee after every game
            </span>
            <p className="text-interactive text-xs font-semibold uppercase tracking-[0.2em] mb-4">Find your court. Build your crew.</p>
            <h1 className="text-primary text-[clamp(2.4rem,6vw,4.2rem)] font-extrabold leading-[1.02] tracking-tight">
              The game brings you here.
            </h1>
            <h1 className="text-secondary text-[clamp(2.4rem,6vw,4.2rem)] font-extrabold leading-[1.02] tracking-tight">
              The people make you{' '}
              <span className="relative whitespace-nowrap">
                <span className="relative z-10">stay.</span>
                <span className="absolute inset-x-[-0.06em] bottom-[0.06em] h-[0.34em] rounded-sm dark:opacity-35" style={{ backgroundColor: LIME }} aria-hidden="true" />
              </span>
            </h1>

            <p className="mt-6 text-muted text-base md:text-lg leading-relaxed max-w-lg">
              Bangalore's pickleball community. Sessions every week in Jayanagar. All levels. No partner needed. Just show up.
            </p>

            <div className="mt-9 flex flex-col sm:flex-row sm:flex-wrap gap-3">
              <Link to="/events" className="glow-interactive inline-flex items-center justify-center gap-2 rounded-full bg-interactive text-inverse px-8 py-4 text-sm font-semibold active:scale-[.98] transition ease-spring w-full sm:w-auto">
                Book a Session
              </Link>
              <a href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className="glass inline-flex items-center justify-center gap-2 rounded-full px-8 py-4 text-sm font-medium text-primary active:scale-[.98] transition ease-spring hover:bg-surface/80 w-full sm:w-auto">
                Join Community
              </a>
              <Link to="/shop" className="glass inline-flex items-center justify-center gap-2 rounded-full px-8 py-4 text-sm font-medium text-primary active:scale-[.98] transition ease-spring hover:bg-surface/80 w-full sm:w-auto">
                Shop Merch
              </Link>
            </div>
          </div>

          {/* Right column — sessions + how it works */}
          <div className="mt-10 lg:mt-0 lg:w-[400px] shrink-0 space-y-4">
            {sessions.length === 0 && (
              <div className="glass rounded-2xl p-5">
                <p className="text-muted text-3xs uppercase tracking-[0.3em] mb-1 font-medium">We play every week</p>
                <p className="text-primary text-sm font-semibold">Next sessions open soon.</p>
                <div className="grid grid-cols-3 gap-2 mt-4">
                  {WEEKLY_RHYTHM.map(r => (
                    <div key={r.day} className="rounded-xl bg-interactive/10 px-2 py-3 text-center">
                      <p className="text-interactive text-sm font-bold">{r.day}</p>
                      <p className="text-primary text-2xs font-semibold mt-0.5">{r.when}</p>
                      <p className="text-muted text-3xs mt-0.5">{r.time}</p>
                    </div>
                  ))}
                </div>
                <a href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className="block text-center text-interactive text-xs font-semibold mt-4 hover:underline">
                  Get new sessions on WhatsApp →
                </a>
              </div>
            )}
            {sessions.length > 0 && (
              <div>
                <p className="text-muted text-3xs uppercase tracking-[0.3em] mb-3 font-medium">Upcoming sessions</p>
                <div className="space-y-2.5">
                  {sessions.slice(0, 5).map(s => {
                    const remaining = Math.max(0, s.maxSlots - s.takenSlots)
                    const full = remaining <= 0
                    return (
                      <Link key={s.id} to={`/events?session=${s.id}`} className="glass flex items-center gap-3.5 rounded-2xl p-4 active:scale-[.98] transition ease-spring hover:border-interactive/30">
                        <div className="w-11 h-11 rounded-xl bg-interactive/10 grid place-items-center shrink-0">
                          <div className="text-center leading-none">
                            <p className="text-interactive text-3xs font-bold uppercase">{new Date(s.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' })}</p>
                            <p className="text-interactive text-sm font-bold">{new Date(s.date + 'T00:00:00').getDate()}</p>
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-primary text-sm font-semibold truncate">{s.title || s.venue}</p>
                          <p className="text-muted text-xs truncate">{s.time} · {s.venue}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={`text-xs font-semibold ${full ? 'text-error' : 'text-interactive'}`}>
                            {full ? 'Full' : `${remaining} left`}
                          </p>
                          <p className="text-muted text-3xs">{'₹'}{s.price}</p>
                        </div>
                      </Link>
                    )
                  })}
                </div>
                {sessions.length > 5 && (
                  <Link to="/events" className="block text-center text-interactive text-xs font-medium mt-3 hover:underline">
                    +{sessions.length - 5} more sessions →
                  </Link>
                )}
              </div>
            )}

          </div>
        </section>
      </div>

      <Benefits />
      <HowItWorksBand />
      <StatsBand />

      {/* The vibe */}
      <section className="px-6 md:px-12 lg:px-20 max-w-7xl mx-auto w-full py-12 md:py-16">
        <div className="grid md:grid-cols-2 gap-8 md:gap-14 items-center">
          <img
            src="/images/community-rally.jpg"
            alt="Four friends mid-rally in a doubles game on an outdoor pickleball court, one laughing"
            width="925" height="1000"
            loading="lazy"
            className="w-full aspect-[4/3] md:aspect-[925/1000] object-cover object-[50%_45%] rounded-3xl shadow-sm"
          />
          <div className="md:max-w-md">
            <p className="text-muted text-3xs uppercase tracking-[0.3em] mb-5 font-medium">The vibe</p>
            <p className="text-primary text-[clamp(1.7rem,4.5vw,2.75rem)] font-extrabold tracking-tight leading-[1.08]">
              Strangers become doubles partners.
            </p>
            <p className="text-secondary text-[clamp(1.7rem,4.5vw,2.75rem)] font-extrabold tracking-tight leading-[1.08] mt-1">
              Doubles partners become friends.
            </p>
            <p className="mt-5 text-muted text-sm md:text-base leading-relaxed">
              The best sessions aren&apos;t about winning. They&apos;re about the conversations between games, the inside jokes, and the &ldquo;same time next week?&rdquo;
            </p>
            <a href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 mt-6 text-sm font-semibold text-interactive hover:underline">
              Join the community →
            </a>
          </div>
        </div>
      </section>

      {/* Member perks / brand partners */}
      <div className="bg-surface-alt border-y border-border/60">
      <section aria-labelledby="perks-heading" className="px-6 md:px-12 lg:px-20 max-w-7xl mx-auto w-full py-12 md:py-16">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6 md:mb-8">
          <div className="max-w-2xl">
            <p className="text-muted text-3xs uppercase tracking-[0.3em] mb-3 font-medium">Member perks</p>
            <h2 id="perks-heading" className="text-primary text-[clamp(1.7rem,4.5vw,2.75rem)] font-extrabold tracking-tight leading-[1.08]">
              Partner brands, member discounts.
            </h2>
            <p className="text-muted text-sm md:text-base mt-2 leading-relaxed">
              We&apos;ve partnered with brands players love. DoC members get exclusive discounts.
            </p>
          </div>
          <Link to="/partners" className="hidden md:inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-interactive hover:underline">
            See all member perks →
          </Link>
        </div>
        <ul className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          {PARTNERS.map(p => (
            <li key={p.id}>
              <Link to={`/partners#${p.id}`} className="group block rounded-3xl p-2 -m-2 hover:bg-surface/60 transition" aria-label={`${p.name}: ${p.tagline}. See member perk`}>
                <PartnerTile partner={p} size="sm" />
                <p className="text-primary text-sm font-bold mt-2.5 group-hover:text-interactive transition">{p.name}</p>
                <p className="text-muted text-xs mt-0.5">{p.category} · {p.tagline}</p>
              </Link>
            </li>
          ))}
        </ul>
        <Link to="/partners" className="md:hidden mt-6 flex items-center justify-center rounded-full border border-border bg-surface px-6 py-3 text-sm font-semibold text-primary active:bg-bg transition">
          See all member perks
        </Link>
      </section>
      </div>

      {/* Final CTA */}
      <section className="px-6 md:px-12 lg:px-20 max-w-7xl mx-auto w-full py-12 md:py-16">
        <div className="relative overflow-hidden rounded-[2rem] px-6 py-12 md:px-12 md:py-16 text-center text-white" style={{ backgroundColor: DEEP }}>
          <span className="absolute -top-16 -right-16 w-56 h-56 rounded-full opacity-20" style={{ backgroundColor: LIME }} aria-hidden="true" />
          <span className="absolute -bottom-20 -left-12 w-48 h-48 rounded-full opacity-10" style={{ backgroundColor: LIME }} aria-hidden="true" />
          <h2 className="relative font-extrabold tracking-tight leading-[1.05] text-[clamp(1.8rem,5vw,3rem)]">
            Your next favourite <span style={{ color: LIME }}>weekend</span> starts here.
          </h2>
          <p className="relative mt-3 text-white/70 text-sm md:text-base">Come alone. Leave with a crew.</p>
          <div className="relative mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link to="/events" className="w-full sm:w-auto inline-flex items-center justify-center rounded-full px-8 py-4 text-sm font-bold active:scale-[.98] transition" style={{ backgroundColor: LIME, color: DEEP }}>
              Book a Session
            </Link>
            <a href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto inline-flex items-center justify-center rounded-full px-8 py-4 text-sm font-semibold text-white border border-white/30 hover:bg-white/10 active:scale-[.98] transition">
              Join Community
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 md:px-12 lg:px-20 max-w-7xl mx-auto w-full py-8 mt-auto border-t border-border/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Logo className="h-9 w-auto" />
          </div>
          <p className="text-muted text-xs hidden sm:block">Play. Connect. Belong.</p>
          <div className="flex items-center gap-2">
            <a href="https://www.instagram.com/dinkovercoffee" target="_blank" rel="noopener noreferrer" className="w-8 h-8 flex items-center justify-center rounded-full border border-border/40 text-muted hover:text-primary transition" title="Instagram">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
            </a>
            <a href={COMMUNITY_URL} target="_blank" rel="noopener noreferrer" className="w-8 h-8 flex items-center justify-center rounded-full border border-border/40 text-muted hover:text-primary transition" title="WhatsApp Community">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
            </a>
          </div>
        </div>
        <div className="flex items-center justify-center gap-3 mt-4 text-muted text-2xs">
          <Link to="/terms" className="hover:text-primary transition">Guidelines</Link>
          <span>·</span>
          <Link to="/privacy" className="hover:text-primary transition">Privacy</Link>
          <span>·</span>
          <Link to="/partners" className="hover:text-primary transition">Partners</Link>
          <span>·</span>
          <a href="mailto:connect@dinkovercoffee.com" className="hover:text-primary transition">connect@dinkovercoffee.com</a>
        </div>
      </footer>

    </div>
  )
}
