import { Link } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { api } from '../api.js'
import ActivityHeatmap from './ActivityHeatmap.jsx'
import {
  SiteHeader, PerksStrip, SiteFooter, Marquee, CourtLines, Scribble, Sticker, SpinBadge, WHATSAPP_URL
} from './brand.jsx'
import { countdownParts, nextOpenSession, spotsLeft } from '../lib/sessionTime.js'

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function dateParts(date) {
  const d = new Date(date + 'T00:00:00')
  return { dow: DOW[d.getDay()], day: d.getDate() }
}

function useNow(enabled) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (!enabled) return
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [enabled])
  return now
}

// The page people decide on: the loudest brand moment. Everything else is
// calmer — see docs/design-principles.md.
export default function Landing() {
  const [sessions, setSessions] = useState(null) // null = loading
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    api.listSessions()
      .then(({ sessions }) => setSessions(sessions || []))
      .catch(() => { setSessions([]); setFailed(true) })
  }, [])

  const next = useMemo(() => nextOpenSession(sessions), [sessions])
  const now = useNow(!!next)
  const cd = next ? countdownParts(next.at, now) : null
  const pad = (n) => String(n).padStart(2, '0')
  const nextName = next ? `${dateParts(next.s.date).dow} ${next.s.time} · ${next.s.title || next.s.venue}` : ''

  return (
    <div className={`flex min-h-screen flex-col overflow-x-hidden bg-bg ${next ? 'pb-[84px] sm:pb-0' : ''}`}>
      <SiteHeader />
      <PerksStrip />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto flex max-w-[1360px] flex-wrap items-stretch gap-8 px-4 pb-10 pt-6 sm:px-8 sm:pt-8">
          <div className="on-block block-panel relative isolate flex min-w-0 flex-[1_1_560px] flex-col gap-5 p-7 sm:p-12 lg:p-14">
            <CourtLines />
            <p className="hand -mb-3 -rotate-3 self-end text-[2.1rem] text-lime">this is just the warm up</p>
            <p className="eyebrow text-[#A8EDD0]">Pickleball · Jayanagar &amp; Basavangudi</p>
            <h1 className="display-xl">The game brings you <Scribble>here.</Scribble></h1>
            <p className="-mt-1 text-[clamp(1.5rem,2.8vw,2.4rem)] font-extrabold leading-[1.1] text-[#A8EDD0]">The people make you stay.</p>
            <p className="max-w-[520px] text-[15px] leading-[1.7] text-on-block-muted">
              Bangalore&apos;s pickleball community. Sessions every week, all levels, no partner needed — we mix the groups and rotate partners every game. Stay for coffee after.
            </p>

            <div className="flex flex-col gap-3.5 rounded-[26px] bg-lime px-5 pb-5 pt-4 text-on-lime sm:px-6 sm:pb-6">
              {next ? (
                <>
                  <p className="text-center text-sm font-bold">Next open session · {nextName}</p>
                  <div className="grid grid-cols-4 gap-2 text-center" role="timer" aria-label={`Starts in ${cd.days} days, ${cd.hours} hours, ${cd.minutes} minutes`}>
                    {[['days', cd.days], ['hours', cd.hours], ['minutes', cd.minutes], ['seconds', cd.seconds]].map(([label, v]) => (
                      <div key={label} aria-hidden="true">
                        <p className="text-[clamp(2.1rem,4vw,3.5rem)] font-black leading-none tabular-nums">{pad(v)}</p>
                        <p className="mt-1.5 text-xs">{label}</p>
                      </div>
                    ))}
                  </div>
                  <Link to={`/events?session=${next.s.id}`} className="inline-flex min-h-[54px] items-center justify-center rounded-full bg-[#003D30] px-6 text-[15px] font-extrabold uppercase tracking-[0.12em] text-[#DDF870] transition ease-spring hover:-translate-y-0.5">
                    Book this session →
                  </Link>
                </>
              ) : (
                <>
                  <p className="text-center text-base font-bold">
                    {sessions === null ? 'Finding the next session…' : sessions.length ? 'This week is full — grab a waitlist spot' : 'New sessions drop every week'}
                  </p>
                  <Link to="/events" className="inline-flex min-h-[54px] items-center justify-center rounded-full bg-[#003D30] px-6 text-[15px] font-extrabold uppercase tracking-[0.12em] text-[#DDF870]">
                    {sessions && sessions.length ? 'Join a waitlist →' : 'See sessions →'}
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Sessions */}
          <div id="sessions" className="flex min-w-0 flex-[1_1_420px] flex-col gap-3.5 py-2 sm:py-6">
            <h2 className="heading-lg text-primary">Grab a court</h2>
            <p className="hand text-[1.9rem] text-coffee">pick a slot, we&apos;ll handle the partners</p>

            {sessions === null && [0, 1, 2].map(i => (
              <div key={i} className="h-[76px] animate-pulse rounded-full border-[1.5px] border-border bg-surface-alt" />
            ))}

            {sessions && sessions.length === 0 && (
              <p className="rounded-3xl border-[1.5px] border-border p-5 text-sm leading-relaxed text-muted">
                {failed ? 'We couldn’t load sessions just now. Try again in a moment, or ask in the WhatsApp group.' : 'No sessions are open right now. New ones are announced in the WhatsApp group first.'}
              </p>
            )}

            {sessions && sessions.slice(0, 5).map(s => {
              const left = spotsLeft(s)
              const { dow, day } = dateParts(s.date)
              const teams = s.event_type === 'dupr_teams'
              return (
                <Link
                  key={s.id}
                  to={`/events?session=${s.id}`}
                  className="flex items-center gap-3.5 rounded-full border-[1.5px] border-border-strong py-2.5 pl-2.5 pr-5 transition ease-spring hover:translate-x-1.5 hover:bg-surface"
                >
                  <span className="grid h-[54px] w-[54px] shrink-0 place-items-center rounded-full bg-interactive text-center leading-none text-inverse">
                    <span><span className="block text-[10px] font-bold uppercase tracking-[0.1em]">{dow}</span><span className="block text-xl font-black">{day}</span></span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold text-primary">{s.title || s.venue}</span>
                    <span className="block truncate text-xs text-muted">{s.time}{s.title ? <span className="hidden sm:inline"> · {s.venue}</span> : null}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.06em] ${left > 0 ? 'bg-lime text-on-lime' : 'bg-interactive text-inverse'}`}>
                      {left > 0 ? `${left} ${teams ? (left === 1 ? 'team' : 'teams') : 'left'}` : 'Waitlist'}
                    </span>
                    <span className="text-xs text-muted">{Number(s.price) === 0 ? 'Free' : `₹${s.price}`}</span>
                  </span>
                </Link>
              )
            })}

            <Link to="/events" className="btn-primary mt-1.5 min-h-[58px] text-base">
              {sessions && sessions.length > 5 ? `See all ${sessions.length} sessions →` : 'See all sessions →'}
            </Link>
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="btn-ghost min-h-[52px] uppercase tracking-[0.1em]">
              Join the WhatsApp crew
            </a>
          </div>
        </section>

        <div className="mx-auto max-w-[1360px] px-4 sm:px-8">
          <Marquee />
        </div>

        {/* Photo + the vibe */}
        <section className="mx-auto flex max-w-[1360px] flex-wrap gap-8 px-4 py-12 sm:px-8">
          <div className="relative min-h-[300px] min-w-0 flex-[1_1_520px] overflow-hidden rounded-[36px] bg-block sm:min-h-[420px]">
            <img src="/session-photo.jpg" alt="Players mid-rally at a Dink Over Coffee session" className="absolute inset-0 h-full w-full object-cover object-[40%_center]" loading="lazy" />
            <SpinBadge className="absolute right-5 top-5 h-[96px] w-[96px] sm:h-[110px] sm:w-[110px]" />
          </div>
          <div className="relative flex min-h-[420px] min-w-0 flex-[1_1_520px] flex-col justify-center gap-4 rounded-[36px] bg-mint px-8 pb-10 pt-28 text-on-mint shadow-[var(--block-edge)] sm:px-14">
            <Sticker className="absolute right-6 top-7">same time next week?</Sticker>
            <p className="text-[clamp(1.75rem,3vw,2.75rem)] font-black leading-[1.05] tracking-[-0.01em]">Strangers&nbsp;→</p>
            <p className="text-[clamp(1.75rem,3vw,2.75rem)] font-black leading-[1.05] tracking-[-0.01em] text-coffee">Doubles partners&nbsp;→</p>
            <p className="text-[clamp(1.75rem,3vw,2.75rem)] font-black leading-[1.05] tracking-[-0.01em]">Friends.</p>
            <p className="mt-1.5 max-w-[460px] text-[15px] leading-[1.7]">
              The best sessions aren&apos;t about winning. They&apos;re about the conversations between games, the inside jokes, and the coffee after.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-[1360px] px-4 pb-14 sm:px-8">
          <ActivityHeatmap />
        </section>
      </main>

      <SiteFooter />

      {/* Phones: keep booking one tap away */}
      {next && (
        <div className="on-block fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 bg-block px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 text-on-block shadow-[0_-8px_24px_rgb(0_0_0/0.18),var(--block-edge)] sm:hidden">
          <span className="min-w-0 flex-1 text-[13px] leading-snug">
            <span className="block truncate font-extrabold">{nextName}</span>
            <span className="block text-on-block-muted">{spotsLeft(next.s)} spots left · {Number(next.s.price) === 0 ? 'Free' : `₹${next.s.price}`}</span>
          </span>
          <Link to={`/events?session=${next.s.id}`} className="inline-flex min-h-[48px] items-center rounded-full bg-lime px-6 text-sm font-extrabold uppercase tracking-[0.08em] text-on-lime">
            Book →
          </Link>
        </div>
      )}
    </div>
  )
}
